const PayrollRun = require('../models/PayrollRun');
const PayrollItem = require('../models/PayrollItem');

const createRun = (data) => PayrollRun.create(data);

const findRunById = (id) => PayrollRun.findById(id);

const findRunByIdPopulated = (id) =>
  PayrollRun.findById(id)
    .populate('createdBy', 'name email role')
    .populate('finalizedBy', 'name email role');

const findRunByMonth = (month) => PayrollRun.findOne({ month });

const findAllRuns = () =>
  PayrollRun.find({})
    .populate('createdBy', 'name email role')
    .populate('finalizedBy', 'name email role')
    .sort({ month: -1 });

const findItemsByRunId = (runId) =>
  PayrollItem.find({ payrollRun: runId })
    .populate('employee')
    .populate('user', 'name email role')
    .sort({ createdAt: 1 });

const findItemsByRunIdRaw = (runId) => PayrollItem.find({ payrollRun: runId });

const findItemById = (id) => PayrollItem.findById(id);

const findItemByIdPopulated = (id) =>
  PayrollItem.findById(id)
    .populate('employee')
    .populate('user', 'name email role');

const deleteItemsByRunId = (runId) => PayrollItem.deleteMany({ payrollRun: runId });

const insertManyItems = (items) => PayrollItem.insertMany(items);

const findFinalizedItemsByUserId = async (userId) => {
  const items = await PayrollItem.find({ user: userId })
    .populate('payrollRun')
    .populate('employee', 'name email position')
    .sort({ month: -1 });
  return items.filter((item) => item.payrollRun && item.payrollRun.status === 'finalized');
};

module.exports = {
  createRun,
  findRunById,
  findRunByIdPopulated,
  findRunByMonth,
  findAllRuns,
  findItemsByRunId,
  findItemsByRunIdRaw,
  findItemById,
  findItemByIdPopulated,
  deleteItemsByRunId,
  insertManyItems,
  findFinalizedItemsByUserId,
};
