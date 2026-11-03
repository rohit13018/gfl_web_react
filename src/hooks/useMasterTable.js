import { useCallback, useEffect, useMemo, useState } from 'react'
import masterService, { formatMasterType, getMasterName } from '../services/masterService'

const byNewest = (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0)

// Ignores case and orders embedded numbers naturally ("Plant 2" before "Plant 10").
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

// Newest first so a freshly added master lands on page one.
const toRows = (records) =>
  [...records].sort(byNewest).map((record) => ({
    ...record,
    name: getMasterName(record) ?? '',
    typeLabel: formatMasterType(record.type),
    status: record.isActive === false ? 'Inactive' : 'Active',
  }))

// The list endpoint isn't paginated (it returns every record), so search, sorting and paging stay client-side.
const useMasterTable = () => {
  const [allMasters, setAllMasters] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchTerm, setSearchTerm] = useState('')
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 })
  const [sortModel, setSortModel] = useState([]) // empty = newest first

  useEffect(() => {
    let active = true

    masterService
      .fetchMasterData()
      .then((records) => {
        if (active) setAllMasters(toRows(records))
      })
      .catch(() => {
        if (active) setError('Unable to load masters. Please try again later.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Re-pull the list after a mutation so the table reflects server state.
  const reload = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      setAllMasters(toRows(await masterService.fetchMasterData()))
    } catch {
      setError('Unable to load masters. Please try again later.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const addMaster = useCallback(
    async (payload) => {
      const created = await masterService.createMasterData(payload)
      await reload()
      setPaginationModel((prev) => ({ ...prev, page: 0 }))
      return created
    },
    [reload]
  )

  const updateMaster = useCallback(
    async (id, payload) => {
      const updated = await masterService.updateMasterData(id, payload)
      await reload()
      return updated
    },
    [reload]
  )

  const deleteMaster = useCallback(
    async (id) => {
      await masterService.deleteMasterData(id)
      await reload()
    },
    [reload]
  )

  const handleSearchChange = useCallback((value) => {
    setPaginationModel((prev) => ({ ...prev, page: 0 }))
    setSearchTerm(value)
  }, [])

  const handleSortModelChange = useCallback((model) => {
    setPaginationModel((prev) => ({ ...prev, page: 0 }))
    setSortModel(model)
  }, [])

  // Sr. No. follows the displayed order, so it's assigned after searching and sorting.
  const rows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    const matches = term
      ? allMasters.filter((master) =>
          [master.typeLabel, master.name, master.status].some((value) =>
            value.toLowerCase().includes(term)
          )
        )
      : allMasters

    const [sort] = sortModel
    const sorted = sort
      ? [...matches].sort((a, b) => {
          const order = collator.compare(a[sort.field], b[sort.field])
          return sort.sort === 'desc' ? -order : order
        })
      : matches

    return sorted.map((master, index) => ({ ...master, srNo: index + 1 }))
  }, [allMasters, searchTerm, sortModel])

  // Deleting the only row on the last page would otherwise strand the grid on an empty page.
  const lastPage = Math.max(0, Math.ceil(rows.length / paginationModel.pageSize) - 1)

  return {
    rows,
    rowCount: rows.length,
    isLoading,
    error,
    searchTerm,
    onSearchChange: handleSearchChange,
    sortModel,
    onSortModelChange: handleSortModelChange,
    paginationModel:
      paginationModel.page > lastPage ? { ...paginationModel, page: lastPage } : paginationModel,
    setPaginationModel,
    addMaster,
    updateMaster,
    deleteMaster,
  }
}

export default useMasterTable
