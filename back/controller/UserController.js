const User = require('../models/User')
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendPasswordResetEmail, sendVerificationEmail } = require('../utils/mailer');

const SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const { CLIENT_URL } = require('../config'); // frontend address used in email links

// Accepts only a normal, non-empty string of at most `max` characters.
// Anything else (an object like {"$gt": ""}, a number, a huge text) returns null,
// so it never reaches a query or a method like .toLowerCase().
const cleanText = (value, max) => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed && trimmed.length <= max ? trimmed : null;
};
const cleanPlace = (place) => cleanText(place, 100);
const cleanEmail = (email) => {
    const clean = cleanText(email, 254);
    return clean ? clean.toLowerCase() : null;
};

// Passwords are not trimmed (a space can be part of a password).
// bcrypt uses only the first 72 bytes, so longer passwords are refused.
const isPassword = (value) =>
    typeof value === 'string' && value.length >= 6 && Buffer.byteLength(value) <= 72;

// Same rule as the frontend: letters of any language, spaces and , . ' -
// (so a name can't carry HTML or a link into the confirmation email)
const NAME = /^[\p{L} ,.'-]{1,50}$/u;
const cleanName = (value) => {
    const clean = cleanText(value, 50);
    return clean && NAME.test(clean) ? clean : null;
};

// Only a hash of the reset token is stored, like a password.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// v = the user's tokenVersion: a password reset increases it and ends old sessions
const generateAccessToken = (user)=>{
    const payload = { id: user._id, v: user.tokenVersion || 0 };
    return jwt.sign(payload,process.env.JWT_ACCESS_SECRET,{expiresIn:'24h'});
}

// Compared against when the email is unknown, so that answer takes as long as
// a wrong password (otherwise the timing shows which emails are registered).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

// Runs `work` without making the answer wait for it. Saving a token and sending
// an email takes time, and only happens for registered emails: if the answer
// waited, its timing would show which emails are registered.
// The answer is already sent, so an error can only be logged.
const runInBackground = (name, work) => {
    work().catch((error) => console.error(`❌ ${name} failed: ${error.message}`));
};

// Creates a new one-time confirmation link for `user`, saves the user and emails the link.
// Returns false if the email could not be sent (the account is still saved,
// so the user can ask for the link again later).
const startEmailVerification = async (user) => {
    const token = crypto.randomBytes(32).toString('hex');
    user.isVerified = false;
    user.verifyToken = hashToken(token);
    user.verifyExpires = Date.now() + VERIFY_TOKEN_TTL_MS;
    await user.save();
    try {
        await sendVerificationEmail(user.useremail, user.username, `${CLIENT_URL}/verify/${token}`);
        return true;
    } catch (error) {
        console.error(`❌ Could not send confirmation email to ${user.useremail}: ${error.message}`);
        return false;
    }
};


class UserController {
    async signup(req,res,next) {
        try {
            const username = cleanName(req.body.username);
            const userlname = cleanName(req.body.userlname);
            const email = cleanEmail(req.body.useremail);
            const {userpassword} = req.body;

            if (!username || !userlname || !email) {
                return res.status(400).json({message: "First name, last name and email are required (names: letters only)"});
            }
            if (!isPassword(userpassword)) {
                return res.status(400).json({message: "Password must be 6 to 72 characters"});
            }

            const candidate = await User.findOne({useremail: email});
            if(candidate){
                return res.status(409).json({message:"User with this email already exists"});
            }

            const hashpassword = await bcrypt.hash(userpassword, SALT_ROUNDS);
            const user = new User({username, userlname, userpassword: hashpassword, useremail: email});
            const sent = await startEmailVerification(user); // saves the user and sends the link

            return res.status(201).json({
                message: sent
                    ? "Account created. Check your email to confirm it."
                    : "Account created, but the confirmation email could not be sent. Try \"Send the link again\" on the sign-in page.",
                emailSent: sent,
            });
        } catch (error) {
            // Two sign-ups with the same email at the same moment: both passed
            // findOne, and the unique index stopped the second one.
            if (error.code === 11000) {
                return res.status(409).json({message:"User with this email already exists"});
            }
            next(error);
        }
    }

    async signin(req,res,next) {
        try {
            const email = cleanEmail(req.body.useremail);
            const {userpassword} = req.body;
            if (!email || typeof userpassword !== 'string' || !userpassword) {
                return res.status(400).json({message: "Email and password are required"});
            }

            const user = await User.findOne({useremail: email}).select('+userpassword');
            // bcrypt runs in both cases (see DUMMY_HASH), so both answers take the same time
            const validPassword = await bcrypt.compare(userpassword, user ? user.userpassword : DUMMY_HASH) && Boolean(user);

            if(!validPassword){
                return res.status(401).json({message: "Invalid email or password"});
            }

            // Checked only after the password, so a stranger can't use this
            // message to find out which emails are registered.
            if(user.isVerified === false){
                return res.status(403).json({
                    message: "Please confirm your email first. Check your inbox for the link.",
                    code: "EMAIL_NOT_VERIFIED",
                });
            }

            const token = generateAccessToken(user);
            return res.json({token, useremail: user.useremail});
        } catch (error) {
            next(error);
        }
    }

    async myAccount(req,res,next){
        try {
            // .lean() returns a plain object: faster, and we only read it here.
            const user = await User.findById(req.user.id).lean();
            if(!user){
                return res.status(404).json({message: 'User not found'});
            }
            return res.json(user);
        } catch (error) {
            next(error);
        }
    }

    async addPlaces(req,res,next){
        try {
            const place = cleanPlace(req.body.place);
            if (!place) {
                return res.status(400).json({message: 'Place is required'});
            }

            // One atomic query: add the place only if it is not in the list yet.
            // Two requests at the same time can no longer overwrite each other.
            const user = await User.findOneAndUpdate(
                {_id: req.user.id, places: {$ne: place}},
                {$push: {places: place}},
                {new: true, projection: {places: 1}}
            );

            if(!user){
                // Nothing matched: either the place is already there, or no such user.
                const exists = await User.exists({_id: req.user.id});
                return exists
                    ? res.status(409).json({message: 'Place already added'})
                    : res.status(404).json({message: 'User not found'});
            }
            return res.json(user.places);
        } catch (error) {
            next(error);
        }
    }

    async deletePlace(req,res,next){
        try {
            const place = cleanPlace(req.body.place);
            if (!place) {
                return res.status(400).json({message: 'Place is required'});
            }

            // One atomic query: remove the place from the list.
            const user = await User.findByIdAndUpdate(
                req.user.id,
                {$pull: {places: place}},
                {new: true, projection: {places: 1}}
            );
            if(!user){
                return res.status(404).json({message: 'User not found'});
            }
            return res.json(user.places);
        } catch (error) {
            next(error);
        }
    }

    async deleteAccount(req,res,next){
        try {
            const user = await User.findByIdAndDelete(req.user.id);
            if(!user){
                return res.status(404).json({message: 'User not found'});
            }
            return res.json({message: 'User was deleted'});
        } catch (error) {
            next(error);
        }
    }

    // User opened the link from the confirmation email.
    async verifyemail(req,res,next) {
        try {
            const {token} = req.body;
            if (typeof token !== 'string' || !token) {
                return res.status(400).json({message: "Token is required"});
            }

            const user = await User.findOne({
                verifyToken: hashToken(token),
                verifyExpires: {$gt: Date.now()},
            });
            if (!user) {
                return res.status(400).json({message: "This link is invalid or has expired"});
            }

            // The link is kept (until it expires) after it is used, so opening it
            // again says "already confirmed" instead of "invalid link". This also
            // covers email scanners that open links before the user does.
            if (user.isVerified) {
                return res.json({message: "Email already confirmed. You can sign in.", alreadyVerified: true});
            }

            user.isVerified = true;
            await user.save();

            return res.json({message: "Email confirmed. You can sign in now."});
        } catch (error) {
            next(error);
        }
    }

    // "Send the email again" (lost email or expired link).
    async resendverification(req,res,next) {
        try {
            const email = cleanEmail(req.body.useremail);
            if (!email) {
                return res.status(400).json({message: "Email is required"});
            }

            // Same answer in every case, so this can't be used to find accounts.
            const answer = {message: "If this account needs confirmation, a new link was sent"};

            const user = await User.findOne({useremail: email});
            res.json(answer);

            if (user && user.isVerified === false) {
                runInBackground('Resending the confirmation email', () => startEmailVerification(user));
            }
        } catch (error) {
            next(error);
        }
    }

    // Step 1: user enters email, we email them a one-time link.
    async forgotpassword(req,res,next) {
        try {
            const email = cleanEmail(req.body.useremail);
            if (!email) {
                return res.status(400).json({message: "Email is required"});
            }

            // Same answer whether the email exists or not,
            // so nobody can use this form to find registered emails.
            const answer = {message: "If this email is registered, a reset link was sent"};

            const user = await User.findOne({useremail: email});
            res.json(answer);

            if (user) {
                runInBackground('Sending the reset email', async () => {
                    const token = crypto.randomBytes(32).toString('hex');
                    user.resetPasswordToken = hashToken(token);
                    user.resetPasswordExpires = Date.now() + RESET_TOKEN_TTL_MS;
                    await user.save();
                    await sendPasswordResetEmail(user.useremail, `${CLIENT_URL}/resetpassword/${token}`);
                });
            }
        } catch (error) {
            next(error);
        }
    }

    // Step 2: user opens the link and sends the token with a new password.
    async resetpassword(req,res,next) {
        try {
            const {token,userpassword} = req.body;
            if (typeof token !== 'string' || !token || !isPassword(userpassword)) {
                return res.status(400).json({message: "Token and password (6 to 72 characters) are required"});
            }

            const user = await User.findOne({
                resetPasswordToken: hashToken(token),
                resetPasswordExpires: {$gt: Date.now()},
            });
            if(!user){
                return res.status(400).json({message: 'Reset link is invalid or expired'});
            }

            user.userpassword = await bcrypt.hash(userpassword, SALT_ROUNDS);
            user.tokenVersion = (user.tokenVersion || 0) + 1; // signs out every device
            user.resetPasswordToken = undefined;
            user.resetPasswordExpires = undefined;
            // The reset link arrived by email, so the email is proven too.
            if (user.isVerified === false) {
                user.isVerified = true;
                user.verifyToken = undefined;
                user.verifyExpires = undefined;
            }
            await user.save();
            return res.json({message: "Password was changed"});
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new UserController();
