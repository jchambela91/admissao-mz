import sequelize from "../config/database.js";
import {Transaction,Account,Client,User} from "../models/index.js";
import { Op } from "sequelize";

class TransactionService {
    async index(){
        const transactions = await Transaction.findAll({
            include: [
                {
                    model: Account,
                    as: "account",
                    attributes: ["id", "name", "balance"]
                },
                {
                    model: Client,
                    as: "client",
                    attributes: ["id", "name", "phone"],
                    required: false
                },
                {
                    model: User,
                    as: "user",
                    attributes: ["id", "name"],
                    required: false
                }
            ],

            order: [
                ["id", "DESC"]
            ]
        });

        return transactions;
    }

    async income(data){
        const dbTransaction = await sequelize.transaction();
        try {
            const {description,value,account_id,client_id,user_id} = data;
            // 1. Procurar a conta
            const account = await Account.findByPk(account_id,
                {
                    transaction: dbTransaction,
                    lock: dbTransaction.LOCK.UPDATE
                }
            );

            if (!account) {
                throw new Error("Conta não encontrada.");
            }
            // 2. Converter o valor recebido
            const valueNumber = Number(value);


            if (
                !Number.isFinite(valueNumber) ||
                valueNumber <= 0
            ) {
                throw new Error(
                    "O valor da entrada deve ser maior que zero."
                );
            }


            // 3. Saldo atual
            const currentBalance = Number(account.balance);


            // 4. Calcular novo saldo
            const newBalance = currentBalance + valueNumber;

            // 5. Criar a transação
            const transaction = await Transaction.create(
                {
                    description,
                    incomes: valueNumber,
                    expenses: 0,
                    balance: newBalance,
                    account_id,
                    client_id:null,
                    user_id
                },
                {
                    transaction: dbTransaction
                }
            );


            // 6. Atualizar saldo da conta
            await account.update({
                    balance: newBalance
                },
                {
                    transaction: dbTransaction
                }
            );
            // 7. Confirmar tudo
            await dbTransaction.commit();
            return transaction;

        } catch (error) {
            await dbTransaction.rollback();
            throw error;
        }
    }

    async expense(data){
        const dbTransaction = await sequelize.transaction();
        try {
            const {description,value,account_id,client_id,user_id} = data;
            // 1. Procurar a conta
            const account = await Account.findByPk(
                account_id,
                {
                    transaction: dbTransaction,
                    lock: dbTransaction.LOCK.UPDATE
                }
            );


            if (!account) {
                throw new Error("Conta não encontrada.");
            }


            // 2. Converter o valor
            const valueNumber = Number(value);


            if (
                !Number.isFinite(valueNumber) ||
                valueNumber <= 0
            ) {
                throw new Error(
                    "O valor da saída deve ser maior que zero."
                );
            }

            // 3. Saldo atual
            const currentBalance =
                Number(account.balance);


            // 4. Verificar saldo
            if (valueNumber > currentBalance) {
                throw new Error(
                    "Saldo insuficiente nesta conta."
                );
            }


            // 5. Calcular novo saldo
            const newBalance =
                currentBalance - valueNumber;


            // 6. Criar movimento
            const transaction = await Transaction.create(
                {
                    description,
                    incomes: 0,
                    expenses: valueNumber,
                    balance: newBalance,
                    account_id,
                    client_id:null,
                    user_id
                },
                {
                    transaction: dbTransaction
                }
            );


            // 7. Atualizar saldo
            await account.update({balance: newBalance},
                {transaction: dbTransaction}
            );
            // 8. Confirmar
            await dbTransaction.commit();
            return transaction;
        } catch (error) {
            await dbTransaction.rollback();
            throw error;
        }
    }

    async cancel(id) {
    const dbTransaction = await sequelize.transaction();

    try {
        const movement = await Transaction.findByPk(id, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE
        });

        if (!movement) {
            throw new Error("Transação não encontrada.");
        }

        if (movement.status === "cancelled") {
            throw new Error("Esta transação já foi cancelada.");
        }

        const account = await Account.findByPk(movement.account_id, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE
        });

        if (!account) {
            throw new Error("Conta da transação não encontrada.");
        }

        const currentBalance = Number(account.balance);
        const income = Number(movement.incomes || 0);
        const expense = Number(movement.expenses || 0);

        let newBalance;

        if (income > 0) {
            // Cancela uma entrada
            newBalance = currentBalance - income;

            if (newBalance < 0) {
                throw new Error(
                    "Não é possível cancelar esta entrada porque a conta não possui saldo suficiente."
                );
            }

        } else if (expense > 0) {
            // Cancela uma saída
            newBalance = currentBalance + expense;

        } else {
            throw new Error("Transação inválida para cancelamento.");
        }

        await account.update({
            balance: newBalance
        }, {
            transaction: dbTransaction
        });

        await movement.update({
            status: "cancelled",
            cancelled_at: new Date()
        }, {
            transaction: dbTransaction
        });

        await dbTransaction.commit();

        return movement;

    } catch (error) {
        await dbTransaction.rollback();
        throw error;
    }
}


  async report(filters){
     const {start_date,end_date,account_id,type,status} = filters;

    const where = {};

    // PERÍODO
    if (start_date && end_date) {
        where.createdAt = {
            [Op.between]: [
                new Date(`${start_date}T00:00:00`),
                new Date(`${end_date}T23:59:59`)
            ]
        };
    }

    // CONTA
    if (account_id){
        where.account_id = account_id;
    }

    // TIPO
    if (type === "income") {
        where.incomes = {
            [Op.gt]: 0
        };
    }

    if (type === "expense") {
        where.expenses = {
            [Op.gt]: 0
        };
    }

    // STATUS
    if (status && status !== "all") {
        where.status = status;
    }

    const transactions = await Transaction.findAll({
        where,
        include: [
            {
                model: Account,
                as: "account",
                attributes: ["id", "name"]
            },
            {
                model: User,
                as: "user",
                attributes: ["id", "name"]
            }
        ],

        order: [["createdAt", "ASC"]]
    });

    return transactions;
}

}


export default new TransactionService();
