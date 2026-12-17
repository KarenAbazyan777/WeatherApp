const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
    const header = req.headers.authorization || '';
    const [type, token] = header.split(' ');

    if (type !== 'Bearer' || !token) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    } catch (error) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }

    try {
        // A password reset increases tokenVersion: tokens made before it are refused.
        // (Tokens from before this check have no "v" and accounts no tokenVersion: both 0.)
        const user = await User.findById(payload.id).select('tokenVersion').lean();
        if (user && (user.tokenVersion || 0) !== (payload.v || 0)) {
            return res.status(401).json({ message: 'Session ended, please sign in again' });
        }
        // No user: the account was deleted; the route itself answers 404.
        req.user = payload;
        next();
    } catch (error) {
        next(error);
    }
};
