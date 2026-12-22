import { useCallback, useEffect, useMemo, useState } from 'react'
import userService from '../services/userService'

const FILTER_KEYS = ['business', 'company', 'location', 'plant']

// `card` is the selected summary card ('' | 'active' | 'inactive' | 'new'), applied alongside the dropdown filters.
const INITIAL_FILTERS = FILTER_KEYS.reduce((acc, key) => ({ ...acc, [key]: '' }), { card: '' })

const EMPTY_SUMMARY = { total: 0, active: 0, inactive: 0, new: 0 }

const NEW_USER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

// A user is "new" when created within the last 7 days.
const isNewUser = (user) => {
  const created = new Date(user.createdAt).getTime()
  return Number.isFinite(created) && Date.now() - created <= NEW_USER_WINDOW_MS
}

const CARD_PREDICATES = {
  active: (user) => user.status === 'Active',
  inactive: (user) => user.status === 'Inactive',
  new: isNewUser,
}

// Multiselect fields hold arrays, but older records may be plain strings.
const toValueList = (value) => (Array.isArray(value) ? value : [value])

const uniqueOptions = (rows, key) =>
  [...new Set(rows.flatMap((row) => toValueList(row[key])))].filter(Boolean).sort()

const matchesFilter = (value, filterValue) =>
  !filterValue || toValueList(value).includes(filterValue)

// Client-side search/filter/pagination over the first 50 rows (API max); move to server-side paging once rows exceed 50.
const MAX_CLIENT_ROWS = 50

const fetchTableData = () =>
  Promise.all([
    userService.fetchUsers({ page: 1, pageSize: MAX_CLIENT_ROWS }),
    userService.fetchUserCountSummary(),
  ])

const useUserTable = () => {
  const [allUsers, setAllUsers] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 })

  useEffect(() => {
    let active = true

    fetchTableData()
      .then(([{ rows }, countSummary]) => {
        if (!active) return
        setAllUsers(rows)
        setSummary(countSummary)
      })
      .catch(() => {
        if (active) setError('Unable to load users. Please try again later.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Re-pull list + summary after a mutation so the table reflects server state.
  const reload = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const [{ rows }, countSummary] = await fetchTableData()
      setAllUsers(rows)
      setSummary(countSummary)
    } catch {
      setError('Unable to load users. Please try again later.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const addUser = useCallback(
    async (payload) => {
      const created = await userService.createUser(payload)
      await reload()
      setPaginationModel((prev) => ({ ...prev, page: 0 }))
      return created
    },
    [reload]
  )

  const updateUser = useCallback(
    async (id, payload) => {
      const updated = await userService.updateUser(id, payload)
      await reload()
      return updated
    },
    [reload]
  )

  const deleteUser = useCallback(
    async (id) => {
      await userService.deleteUser(id)
      await reload()
    },
    [reload]
  )

  const setFilter = useCallback((key, value) => {
    setPaginationModel((prev) => ({ ...prev, page: 0 }))
    setFilters((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleSearchChange = useCallback((value) => {
    setPaginationModel((prev) => ({ ...prev, page: 0 }))
    setSearchTerm(value)
  }, [])

  const clearFilters = useCallback(() => {
    setPaginationModel((prev) => ({ ...prev, page: 0 }))
    setFilters(INITIAL_FILTERS)
    setSearchTerm('')
  }, [])

  const filterOptions = useMemo(
    () => ({
      business: uniqueOptions(allUsers, 'business'),
      company: uniqueOptions(allUsers, 'company'),
      location: uniqueOptions(allUsers, 'location'),
      plant: uniqueOptions(allUsers, 'plant'),
      persona: uniqueOptions(allUsers, 'persona'),
    }),
    [allUsers]
  )

  const rows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()

    return allUsers.filter((user) => {
      if (filters.card && !CARD_PREDICATES[filters.card]?.(user)) return false
      const matchesFilters = FILTER_KEYS.every((key) => matchesFilter(user[key], filters[key]))
      if (!matchesFilters) return false
      if (!term) return true

      return [user.email, user.business, user.company, user.location, user.plant, user.persona]
        .flatMap(toValueList)
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    })
  }, [allUsers, filters, searchTerm])

  // Deleting the only row on the last page would otherwise strand the grid on an empty page.
  const lastPage = Math.max(0, Math.ceil(rows.length / paginationModel.pageSize) - 1)

  return {
    rows,
    rowCount: rows.length,
    isLoading,
    error,
    summary,
    searchTerm,
    onSearchChange: handleSearchChange,
    filters,
    filterOptions,
    setFilter,
    clearFilters,
    paginationModel:
      paginationModel.page > lastPage ? { ...paginationModel, page: lastPage } : paginationModel,
    setPaginationModel,
    addUser,
    updateUser,
    deleteUser,
  }
}

export default useUserTable
