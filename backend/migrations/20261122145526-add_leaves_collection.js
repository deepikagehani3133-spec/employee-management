module.exports = {
  /**
   * @param db {import('mongodb').Db}
   * @param client {import('mongodb').MongoClient}
   * @returns {Promise<void>}
   */
  async up(db, client) {
    await db.collection('leaves').createIndex({ employee: 1, user: 1, startDate: 1, endDate: 1 });
  },

  async down(db, client) {
    await db.collection('leaves').dropIndex({ employee: 1, user: 1, startDate: 1, endDate: 1 });
  }
};
