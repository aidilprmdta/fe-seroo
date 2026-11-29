// Pure helper for Crew daily dashboard statistics with pagination across today's completed orders.

const MAX_STATS_PAGES = 10;
const PAGE_SIZE = 100;

export async function computeDailyCrewStats({
  listOrders,
  outletId,
  userId,
  todayStart,
}) {
  if (!outletId || !userId) {
    return { transactionCount: 0, totalSalesMinor: 0, truncated: false };
  }

  let page = 1;
  let transactionCount = 0;
  let totalSales = 0;
  let truncated = false;

  while (page <= MAX_STATS_PAGES) {
    const response = await listOrders(outletId, {
      status: 'COMPLETED',
      page,
      pageSize: PAGE_SIZE,
    });
    const orders = response?.data?.orders ?? response?.orders ?? [];
    const hasNextPage = Boolean(
      response?.data?.pagination?.hasNextPage ?? response?.pagination?.hasNextPage,
    );

    if (orders.length === 0) {
      break;
    }

    let reachedBeforeToday = false;
    for (const order of orders) {
      const createdMs = order?.createdAt ? new Date(order.createdAt).getTime() : 0;
      if (createdMs < todayStart) {
        reachedBeforeToday = true;
        continue;
      }
      if (order?.status === 'COMPLETED' && order?.crew?.id === userId) {
        transactionCount += 1;
        totalSales += Number(order.total || 0);
      }
    }

    if (!hasNextPage || reachedBeforeToday) {
      break;
    }
    if (page === MAX_STATS_PAGES) {
      truncated = true;
      break;
    }
    page += 1;
  }

  return {
    transactionCount,
    totalSales,
    truncated,
  };
}
