const holidayRepo = require('../repositories/holidayRepository');
const AppError = require('../utils/AppError');

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const validateDateKey = (value) => {
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) {
    throw AppError.badRequest('date must be in YYYY-MM-DD format');
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw AppError.badRequest(`Invalid calendar date: ${value}`);
  }
  return value;
};

const listHolidays = ({ year, month } = {}) => {
  if (month && !MONTH_REGEX.test(month)) {
    throw AppError.badRequest('month must be in YYYY-MM format');
  }
  return holidayRepo.findAll({ year, month });
};

const getHolidayMapForMonth = async (month) => {
  const list = await holidayRepo.findByMonth(month);
  return new Map(list.map((h) => [h.date, h]));
};

const getHolidayByDate = (date) => holidayRepo.findByDate(date);

const createHoliday = async ({ date, name, description = '', isPaid = true } = {}) => {
  const dateKey = validateDateKey(date);
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw AppError.badRequest('Holiday name is required');
  }
  const existing = await holidayRepo.findByDate(dateKey);
  if (existing) {
    throw AppError.conflict(`A holiday already exists on ${dateKey}`);
  }
  return holidayRepo.create({
    date: dateKey,
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    isPaid: Boolean(isPaid),
    year: Number(dateKey.slice(0, 4)),
  });
};

const updateHoliday = async (id, { date, name, description, isPaid } = {}) => {
  const holiday = await holidayRepo.findById(id);
  if (!holiday) {
    throw AppError.notFound('Holiday not found');
  }
  if (date !== undefined) {
    const dateKey = validateDateKey(date);
    if (dateKey !== holiday.date) {
      const existing = await holidayRepo.findByDate(dateKey);
      if (existing) throw AppError.conflict(`A holiday already exists on ${dateKey}`);
      holiday.date = dateKey;
      holiday.year = Number(dateKey.slice(0, 4));
    }
  }
  if (name !== undefined) {
    if (!name || typeof name !== 'string' || !name.trim()) {
      throw AppError.badRequest('Holiday name cannot be empty');
    }
    holiday.name = name.trim();
  }
  if (description !== undefined) {
    holiday.description = typeof description === 'string' ? description.trim() : '';
  }
  if (isPaid !== undefined) {
    holiday.isPaid = Boolean(isPaid);
  }
  return holiday.save();
};

const deleteHoliday = async (id) => {
  const removed = await holidayRepo.remove(id);
  if (!removed) {
    throw AppError.notFound('Holiday not found');
  }
  return { deleted: true, id };
};

module.exports = {
  listHolidays,
  getHolidayMapForMonth,
  getHolidayByDate,
  createHoliday,
  updateHoliday,
  deleteHoliday,
};
