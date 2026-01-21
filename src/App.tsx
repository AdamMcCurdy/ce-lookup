import { useState, useMemo, useCallback } from 'react'
import ceData from './data/ce_data.json'
import type { CategoricalExclusion, AgencyGroup } from './types'
import './App.css'

const data = ceData as CategoricalExclusion[]
const AUTH_KEY = 'ce-lookup-auth'

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (password === 'Shannon') {
      localStorage.setItem(AUTH_KEY, 'true')
      onLogin()
    } else {
      setError(true)
      setPassword('')
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>CE Lookup</h1>
        <p>Federal Categorical Exclusion Finder</p>
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(false) }}
            className={error ? 'error' : ''}
            autoFocus
          />
          <button type="submit">Login</button>
          {error && <span className="error-msg">Incorrect password</span>}
        </form>
      </div>
    </div>
  )
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() =>
    localStorage.getItem(AUTH_KEY) === 'true'
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedParent, setSelectedParent] = useState<string | null>(null)
  const [selectedAgency, setSelectedAgency] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  // Build agency hierarchy
  const agencyGroups = useMemo((): AgencyGroup[] => {
    const groups: Record<string, AgencyGroup> = {}

    data.forEach(ce => {
      if (!groups[ce.parent]) {
        groups[ce.parent] = {
          code: ce.parent,
          name: ce.parentName,
          subAgencies: [],
          count: 0
        }
      }
      groups[ce.parent].count++

      const subAgency = groups[ce.parent].subAgencies.find(s => s.code === ce.agency)
      if (subAgency) {
        subAgency.count++
      } else if (ce.agency !== ce.parent) {
        groups[ce.parent].subAgencies.push({
          code: ce.agency,
          name: ce.agencyName,
          count: 1
        })
      }
    })

    return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name))
  }, [])

  // Filter results
  const filteredResults = useMemo(() => {
    let results = data

    if (selectedParent) {
      results = results.filter(ce => ce.parent === selectedParent)
    }

    if (selectedAgency) {
      results = results.filter(ce => ce.agency === selectedAgency)
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()

      // Parse quoted terms (exact word match) and unquoted terms (partial match)
      const exactTerms: string[] = []
      const partialTerms: string[] = []

      // Extract quoted phrases first
      const withoutQuoted = query.replace(/"([^"]+)"/g, (_, term) => {
        exactTerms.push(term.trim())
        return ''
      })

      // Remaining words are partial matches
      withoutQuoted.split(/\s+/).filter(t => t.length > 0).forEach(t => partialTerms.push(t))

      results = results.filter(ce => {
        const searchText = `${ce.text} ${ce.category || ''} ${ce.agencyName}`.toLowerCase()

        // Check partial matches (contains)
        const partialsMatch = partialTerms.every(term => searchText.includes(term))

        // Check exact word matches (word boundaries)
        const exactsMatch = exactTerms.every(term => {
          const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
          return regex.test(searchText)
        })

        return partialsMatch && exactsMatch
      })
    }

    return results.slice(0, 100) // Limit for performance
  }, [searchQuery, selectedParent, selectedAgency])

  const handleAgencySelect = useCallback((parentCode: string, agencyCode?: string) => {
    if (agencyCode) {
      setSelectedAgency(agencyCode)
      setSelectedParent(parentCode)
    } else if (selectedParent === parentCode && !selectedAgency) {
      setSelectedParent(null)
    } else {
      setSelectedParent(parentCode)
      setSelectedAgency(null)
    }
  }, [selectedParent, selectedAgency])

  const clearFilters = useCallback(() => {
    setSelectedParent(null)
    setSelectedAgency(null)
    setSearchQuery('')
  }, [])

  const selectedParentData = agencyGroups.find(g => g.code === selectedParent)

  const handleLogout = () => {
    localStorage.removeItem(AUTH_KEY)
    setIsAuthenticated(false)
  }

  if (!isAuthenticated) {
    return <LoginScreen onLogin={() => setIsAuthenticated(true)} />
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div>
            <h1>CE Lookup</h1>
            <p className="subtitle">Federal Categorical Exclusion Finder</p>
          </div>
          <button className="logout-btn" onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <div className="search-container">
        <div className="search-box">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/>
            <path d="M21 21l-4.35-4.35"/>
          </svg>
          <input
            type="text"
            placeholder='Search CEs... (use "oil" for exact word)'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button className="clear-search" onClick={() => setSearchQuery('')}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>
          )}
        </div>

        <button
          className={`filter-toggle ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>
          </svg>
          Agencies
        </button>
      </div>

      {(selectedParent || selectedAgency) && (
        <div className="active-filters">
          <span className="filter-label">Filtering:</span>
          {selectedParent && (
            <span className="filter-chip">
              {selectedParentData?.name || selectedParent}
              {selectedAgency && ` > ${data.find(d => d.agency === selectedAgency)?.agencyName}`}
            </span>
          )}
          <button className="clear-all" onClick={clearFilters}>Clear</button>
        </div>
      )}

      {showFilters && (
        <div className="filter-panel">
          <div className="agency-list">
            {agencyGroups.map(group => (
              <div key={group.code} className="agency-group">
                <button
                  className={`agency-button ${selectedParent === group.code && !selectedAgency ? 'selected' : ''}`}
                  onClick={() => handleAgencySelect(group.code)}
                >
                  <span className="agency-name">{group.code}</span>
                  <span className="agency-count">{group.count}</span>
                </button>

                {selectedParent === group.code && group.subAgencies.length > 0 && (
                  <div className="sub-agencies">
                    {group.subAgencies.map(sub => (
                      <button
                        key={sub.code}
                        className={`sub-agency-button ${selectedAgency === sub.code ? 'selected' : ''}`}
                        onClick={() => handleAgencySelect(group.code, sub.code)}
                      >
                        <span>{sub.code}</span>
                        <span className="agency-count">{sub.count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="results-info">
        <span>{filteredResults.length}{filteredResults.length === 100 ? '+' : ''} results</span>
        {filteredResults.length === 100 && <span className="hint">Refine search for more</span>}
      </div>

      <div className="results">
        {filteredResults.map(ce => (
          <div
            key={ce.id}
            className={`result-card ${expandedId === ce.id ? 'expanded' : ''}`}
            onClick={() => setExpandedId(expandedId === ce.id ? null : ce.id)}
          >
            <div className="result-header">
              <span className="agency-badge">{ce.agency}</span>
              {ce.category && <span className="category-badge">{ce.category}</span>}
            </div>
            <p className="result-text">
              {expandedId === ce.id ? ce.fullText : ce.text.slice(0, 150) + (ce.text.length > 150 ? '...' : '')}
            </p>
            <div className="result-footer">
              <span className="parent-name">{ce.parentName}</span>
              {ce.text.length > 150 && (
                <span className="expand-hint">{expandedId === ce.id ? 'Tap to collapse' : 'Tap to expand'}</span>
              )}
            </div>
          </div>
        ))}

        {filteredResults.length === 0 && (
          <div className="no-results">
            <p>No categorical exclusions found</p>
            <p className="hint">Try different search terms or clear filters</p>
          </div>
        )}
      </div>

      <footer className="footer">
        <p>Data: CEQ CE Catalog (May 2024)</p>
        <p className="disclaimer">Verify CEs with agency NEPA procedures</p>
      </footer>
    </div>
  )
}

export default App
