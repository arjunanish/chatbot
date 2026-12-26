const Customer = require('../models/Customer');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

// Internal Service Helper: Find or Create Customer by WhatsApp Phone scoped by Restaurant
const findOrCreateCustomer = async (restaurantId, whatsappId, phone, name = 'WhatsApp Guest') => {
  let customer = await Customer.findOne({
    restaurantId,
    $or: [{ whatsappId }, { phone }]
  });

  if (!customer) {
    customer = await Customer.create({
      restaurantId,
      whatsappId,
      phone,
      name: name || 'WhatsApp Guest'
    });
  } else if (name && name !== 'WhatsApp Guest' && customer.name === 'WhatsApp Guest') {
    customer.name = name;
    await customer.save();
  }

  return customer;
};

// Admin: Get All Customers with Pagination & ReDoS-safe Search (scoped by req.user.restaurantId)
const getCustomers = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;
  const search = req.query.search;

  const query = { restaurantId };
  if (search && String(search).trim()) {
    const safeSearch = escapeRegex(String(search).trim());
    query.$or = [
      { name: { $regex: safeSearch, $options: 'i' } },
      { phone: { $regex: safeSearch, $options: 'i' } },
      { whatsappId: { $regex: safeSearch, $options: 'i' } }
    ];
  }

  const total = await Customer.countDocuments(query);
  const customers = await Customer.find(query)
    .sort({ lastOrderAt: -1, createdAt: -1 })
    .skip(skip)
    .limit(limit);

  return ApiResponse.success(res, 'Customers retrieved successfully', {
    customers,
    pagination: {
      total,
      page,
      pages: Math.ceil(total / limit),
      limit
    }
  });
});

// Admin: Get Customer Details by ID (strictly scoped by req.user.restaurantId)
const getCustomerById = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const customer = await Customer.findOne({
    _id: req.params.id,
    restaurantId
  });

  if (!customer) {
    return next(new AppError('Customer not found or unauthorized.', 404));
  }

  return ApiResponse.success(res, 'Customer details retrieved', { customer });
});

// Admin: Update Customer Profile (strictly scoped by req.user.restaurantId)
const updateCustomer = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const { id } = req.params;
  const customer = await Customer.findOne({
    _id: id,
    restaurantId
  });

  if (!customer) {
    return next(new AppError('Customer not found or unauthorized.', 404));
  }

  if (req.body.name !== undefined) customer.name = String(req.body.name).trim();
  if (req.body.address && typeof req.body.address === 'object') {
    customer.address = {
      ...(customer.address ? customer.address.toObject() : {}),
      street: req.body.address.street !== undefined ? String(req.body.address.street).trim() : customer.address?.street || '',
      city: req.body.address.city !== undefined ? String(req.body.address.city).trim() : customer.address?.city || '',
      landmark: req.body.address.landmark !== undefined ? String(req.body.address.landmark).trim() : customer.address?.landmark || '',
      fullAddress: req.body.address.fullAddress !== undefined ? String(req.body.address.fullAddress).trim() : customer.address?.fullAddress || ''
    };
  }
  if (req.body.active !== undefined) customer.active = Boolean(req.body.active);

  await customer.save();

  return ApiResponse.success(res, 'Customer updated successfully', { customer });
});

module.exports = {
  findOrCreateCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer
};
