import apiService from './apiService'

// Web Admin User endpoints. CRUD routes take the MongoDB _id.
const BASE = '/web/cxo/users'

// Builds a query string; array values become repeated keys, empty values are skipped.
const buildQuery = (params = {}) => {
  const search = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return

    if (Array.isArray(value)) {
      value.filter((item) => item !== undefined && item !== null && item !== '').forEach((item) =>
        search.append(key, item)
      )
    } else {
      search.append(key, value)
    }
  })

  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

// Returns { rows, pagination }. Accepts page, pageSize, search, filters, sortBy, sortOrder.
const fetchUsers = async (params = {}) => {
  const res = await apiService.get(`${BASE}${buildQuery(params)}`)

  return {
    rows: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination ?? {
      page: 1,
      pageSize: 0,
      totalRecords: 0,
      totalPages: 0,
    },
  }
}

// Server pages can overlap when the sort isn't stable, which would yield duplicate row ids.
const dedupeById = (rows) => [...new Map(rows.map((row) => [row._id ?? row.id, row])).values()]

// Fetches every page from the API (the API serves at most 10 per page regardless of pageSize) and returns all rows combined.
const fetchAllUsers = async (params = {}, pageSize = 50) => {
  // Sort on a unique field: createdAt has many ties (bulk imports), which made pages overlap and drop records.
  params = { sortBy: 'email', sortOrder: 'asc', ...params }
  const first = await fetchUsers({ ...params, page: 1, pageSize })
  const totalPages = first.pagination.totalPages ?? 1

  if (totalPages <= 1) return dedupeById(first.rows)

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchUsers({ ...params, page: i + 2, pageSize }).then((res) => res.rows)
    )
  )

  const rows = dedupeById([...first.rows, ...rest.flat()])
  if (rows.length < first.pagination.totalRecords) {
    console.warn(`fetchAllUsers: got ${rows.length} unique users, API reports ${first.pagination.totalRecords}`)
  }
  return rows
}

// Normalizes count-summary into the shape the dashboard summary cards use.
const fetchUserCountSummary = async () => {
  const res = await apiService.get(`${BASE}/count-summary`)
  const data = res?.data ?? {}

  return {
    total: data.totalUser ?? 0,
    active: data.activeUser ?? 0,
    inactive: data.inactiveUser ?? 0,
    new: data.newUser ?? 0,
  }
}

const fetchUser = async (id) => {
  const res = await apiService.get(`${BASE}/${id}`)
  return res?.data ?? null
}

const createUser = async (payload) => {
  const res = await apiService.post(BASE, payload)
  return res?.data ?? null
}

const updateUser = async (id, payload) => {
  const res = await apiService.put(`${BASE}/${id}`, payload)
  return res?.data ?? null
}

const deleteUser = (id) => apiService.delete(`${BASE}/${id}`)

const userService = {
  fetchUsers,
  fetchAllUsers,
  fetchUserCountSummary,
  fetchUser,
  createUser,
  updateUser,
  deleteUser,
}

export default userService
