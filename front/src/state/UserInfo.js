import { makeAutoObservable } from 'mobx';

class UserInfo {
    isAuth = false;
    accountInfo = '';      // data from /myaccount
    iscreated = false;     // shows "user is created" after sign-up

    constructor() {
        makeAutoObservable(this, {}, { autoBind: true });
    }

    setIsAuth(bool) {
        this.isAuth = bool;
    }

    setIsCreated(bool) {
        this.iscreated = bool;
    }

    setAccountInfo(info) {
        this.accountInfo = info;
    }

    setPlaces(places) {
        if (this.accountInfo) {
            this.accountInfo.places = places;
        }
    }
}

export default UserInfo;
