module.exports = {
  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async up(db, client) {
    // Add default role to users
    await db.collection('users').updateMany({}, { $set: { role: 'EMPLOYEE' } });

    // Add default leave balances to employees
    await db.collection('employees').updateMany({}, {
      $set: {
        leaveBalances: {
          vacation: 0,
          sick: 0,
          personal: 0
        }
      }
    });
  },

  async down(db, client) {
    // Remove role from users
    await db.collection('users').updateMany({}, { $unset: { role: "" } });

    // Remove leave balances from employees
    await db.collection('employees').updateMany({}, { $unset: { leaveBalances: "" } });
  }
};
