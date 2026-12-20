const Permission = require('../models/Permission');

const count = () => Permission.countDocuments();

const findAll = () => Permission.find({}).sort({ group: 1, key: 1 });

const findById = (id) => Permission.findById(id);

const findByKey = (key) => Permission.findOne({ key: String(key || '').toLowerCase().trim() });

const findAllKeys = async () => {
  const docs = await Permission.find({}, { key: 1, _id: 0 }).lean();
  return docs.map((d) => d.key);
};

const create = (data) => Permission.create(data);

const insertMany = (docs) => Permission.insertMany(docs, { ordered: false });

const remove = (id) => Permission.findByIdAndDelete(id);

module.exports = {
  count,
  findAll,
  findById,
  findByKey,
  findAllKeys,
  create,
  insertMany,
  remove,
};
