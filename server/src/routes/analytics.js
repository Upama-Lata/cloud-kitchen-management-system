const express = require('express');
const Order = require('../models/Order');
const Ingredient = require('../models/Ingredient');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

function buildDateFilter(startDate, endDate) {
  const filter = {};
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) {
      filter.createdAt.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }
  return filter;
}

async function computeAnalyticsData({ startDate, endDate, brandId }) {
  const dateFilter = buildDateFilter(startDate, endDate);

  const [allOrders, ingredients] = await Promise.all([
    Order.find(dateFilter).sort({ createdAt: 1 }).lean(),
    Ingredient.find().sort({ currentStock: 1 }).lean(),
  ]);

  const paidOrders = allOrders.filter(
    (o) => o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled'
  );

  // If brandId filter is specified, scope revenue & orders to matching brand items
  const scopedPaidOrders =
    brandId && brandId !== 'all'
      ? paidOrders.filter((o) =>
          o.items.some((item) => String(item.brandId) === String(brandId))
        )
      : paidOrders;

  let totalRevenue = 0;
  const brandMap = new Map();
  const itemMap = new Map();
  const dailyMap = new Map();

  for (const order of scopedPaidOrders) {
    const matchingItems =
      brandId && brandId !== 'all'
        ? order.items.filter((i) => String(i.brandId) === String(brandId))
        : order.items;

    const orderRevenue =
      brandId && brandId !== 'all'
        ? matchingItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
        : order.billing?.grandTotal || 0;

    totalRevenue += orderRevenue;

    const dateKey = new Date(order.createdAt).toISOString().slice(0, 10);
    const dayEntry = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
    dayEntry.revenue += orderRevenue;
    dayEntry.orders += 1;
    dailyMap.set(dateKey, dayEntry);

    const seenBrandsInOrder = new Set();
    for (const item of matchingItems) {
      const bName = item.brandName || 'Unknown Brand';
      const bEntry = brandMap.get(bName) || {
        brandName: bName,
        revenue: 0,
        itemsSold: 0,
        ordersCount: 0,
      };
      const lineTotal = item.price * item.quantity;
      bEntry.revenue += lineTotal;
      bEntry.itemsSold += item.quantity;
      if (!seenBrandsInOrder.has(bName)) {
        bEntry.ordersCount += 1;
        seenBrandsInOrder.add(bName);
      }
      brandMap.set(bName, bEntry);

      const itemKey = `${item.name}__${bName}`;
      const iEntry = itemMap.get(itemKey) || {
        name: item.name,
        brandName: bName,
        quantitySold: 0,
        revenue: 0,
      };
      iEntry.quantitySold += item.quantity;
      iEntry.revenue += lineTotal;
      itemMap.set(itemKey, iEntry);
    }
  }

  const totalOrders = scopedPaidOrders.length;
  const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const statusCounts = {};
  for (const o of allOrders) {
    const key = o.orderStatus;
    statusCounts[key] = (statusCounts[key] || 0) + 1;
  }

  const orderStatusDistribution = Object.entries(statusCounts).map(([status, count]) => ({
    status,
    label: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    count,
  }));

  const lowStockInventory = ingredients
    .filter((ing) => ing.currentStock <= ing.minThreshold)
    .map((ing) => ({
      _id: ing._id,
      name: ing.name,
      sku: ing.sku,
      currentStock: ing.currentStock,
      minThreshold: ing.minThreshold,
      unit: ing.unit,
      category: ing.category,
    }));

  const brandWiseRevenue = [...brandMap.values()].sort((a, b) => b.revenue - a.revenue);
  const topSellingItems = [...itemMap.values()]
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 8);
  const dailyRevenueTrend = [...dailyMap.values()].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    summary: {
      totalRevenue: Math.round(totalRevenue),
      totalOrders,
      averageOrderValue,
      lowStockCount: lowStockInventory.length,
    },
    brandWiseRevenue,
    topSellingItems,
    lowStockInventory,
    orderStatusDistribution,
    dailyRevenueTrend,
    recentOrders: scopedPaidOrders.slice(-20).reverse(),
  };
}

// GET /api/analytics
router.get(
  '/',
  protect,
  authorize('kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const { startDate, endDate, brandId } = req.query;
      const analytics = await computeAnalyticsData({ startDate, endDate, brandId });
      res.json({ success: true, ...analytics });
    } catch (err) {
      next(err);
    }
  }
);

function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// GET /api/analytics/export-csv
router.get(
  '/export-csv',
  protect,
  authorize('kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const { startDate, endDate, brandId } = req.query;
      const data = await computeAnalyticsData({ startDate, endDate, brandId });

      const lines = [
        'Report Section,Metric/Order,Brand/Details,Value/Amount,Status/Date',
        `Summary,Total Revenue,All Paid Orders,${data.summary.totalRevenue},INR`,
        `Summary,Total Orders,Completed & Active Paid,${data.summary.totalOrders},Count`,
        `Summary,Average Order Value,Per Paid Order,${data.summary.averageOrderValue},INR`,
        `Summary,Low Stock Alerts,Ingredients <= Threshold,${data.summary.lowStockCount},Items`,
        '',
        'Order Number,Customer,Brands,Grand Total (INR),Order Status,Created At',
      ];

      for (const order of data.recentOrders) {
        const brands = [...new Set(order.items.map((i) => i.brandName))].join(' | ');
        lines.push(
          [
            escapeCsv(order.orderNumber),
            escapeCsv(order.customerName),
            escapeCsv(brands),
            escapeCsv(order.billing?.grandTotal || 0),
            escapeCsv(order.orderStatus),
            escapeCsv(new Date(order.createdAt).toISOString()),
          ].join(',')
        );
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ckms-analytics-report-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(lines.join('\n'));
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
