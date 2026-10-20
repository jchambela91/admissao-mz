import { Account } from "../models/index.js";

class AccountService {
    async store(data){
        const account = await Account.create(data);
        return account;
    }

    async index(){
        const accounts = await Account.findAll({
            order: [["id", "DESC"]]});
        return accounts;
    }


    async findById(id){
        const account = await Account.findByPk(id);
        return account;
    }


    async update(id, data){
        const account = await Account.findByPk(id);
        if (!account) {
            return null;
        }
        await account.update(data);
        return account;
    }


    async destroy(id){
        const account = await Account.findByPk(id);
        if (!account){
            return null;
        }
        await account.destroy();
        return account;
    }

}
export default new AccountService();