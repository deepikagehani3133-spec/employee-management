const assetService = require('../services/assetService');

const list = async (req, res, next) => {
  try {
    const assets = await assetService.listAssets({
      status: req.query.status,
      assignedTo: req.query.assignedTo,
      category: req.query.category,
    });
    return res.status(200).json({ data: assets });
  } catch (err) {
    return next(err);
  }
};

const getMy = async (req, res, next) => {
  try {
    const assets = await assetService.getMyAssets(req.user.id);
    return res.status(200).json({ data: assets });
  } catch (err) {
    return next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const asset = await assetService.createAsset(req.body || {});
    return res.status(201).json({ data: asset });
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const asset = await assetService.updateAsset(req.params.id, req.body || {});
    return res.status(200).json({ data: asset });
  } catch (err) {
    return next(err);
  }
};

const assign = async (req, res, next) => {
  try {
    const asset = await assetService.assignAsset(req.params.id, req.body || {});
    return res.status(200).json({ data: asset });
  } catch (err) {
    return next(err);
  }
};

const returnAsset = async (req, res, next) => {
  try {
    const asset = await assetService.returnAsset(req.params.id, req.body || {});
    return res.status(200).json({ data: asset });
  } catch (err) {
    return next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const result = await assetService.deleteAsset(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  list,
  getMy,
  create,
  update,
  assign,
  returnAsset,
  remove,
};
