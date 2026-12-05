// Preview controls only. Live filtering, counts and pagination belong to FastAPI.
export function demoPage<T>(items: T[], requestedPage: number, pageSize: number) {
  const page = Math.min(Math.max(1, requestedPage), Math.max(1, Math.ceil(items.length / pageSize)))
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, page_size: pageSize }
}
