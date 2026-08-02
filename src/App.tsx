import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Subject, EMPTY } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { searchApiPromise, searchApiRxjs } from './services/searchApi';
import type { SearchResult } from './services/searchApi';

interface LogItem {
  id: string;
  time: string;
  source: 'imperative' | 'rxjs';
  query: string;
  status: 'pending' | 'completed' | 'cancelled';
  latency?: number;
}

// Helper to format time with milliseconds
const getFormattedTime = () => {
  const now = new Date();
  const hrs = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');
  const secs = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${hrs}:${mins}:${secs}.${ms}`;
};

export default function App() {
  const [imperativeInput, setImperativeInput] = useState('');
  const [imperativeResults, setImperativeResults] = useState<string[]>([]);
  const [imperativeDisplayQuery, setImperativeDisplayQuery] = useState('');
  const [imperativeCount, setImperativeCount] = useState(0);

  const [rxjsInput, setRxjsInput] = useState('');
  const [rxjsResults, setRxjsResults] = useState<string[]>([]);
  const [rxjsDisplayQuery, setRxjsDisplayQuery] = useState('');
  const [rxjsCount, setRxjsCount] = useState(0);

  const [logs, setLogs] = useState<LogItem[]>([]);

  // Refs for tracking requests and keeping state callbacks fresh
  const searchSubject = useRef(new Subject<string>());
  const logCounter = useRef(0);

  // Unified logging helper
  const addLog = useCallback((source: 'imperative' | 'rxjs', query: string): string => {
    const id = `${source}-${++logCounter.current}`;
    
    if (source === 'imperative') {
      setImperativeCount(c => c + 1);
    } else {
      setRxjsCount(c => c + 1);
    }

    setLogs(prev => [
      {
        id,
        time: getFormattedTime(),
        source,
        query,
        status: 'pending',
      },
      ...prev,
    ]);

    return id;
  }, []);

  const updateLogStatus = useCallback((
    id: string,
    status: 'completed' | 'cancelled',
    latency?: number
  ) => {
    setLogs(prev =>
      prev.map(item =>
        item.id === id ? { ...item, status, latency } : item
      )
    );
  }, []);

  const clearLogs = () => {
    setLogs([]);
    setImperativeCount(0);
    setRxjsCount(0);
  };

  // ============================================================================
  // 1. IMPERATIVE APPROACH (Standard React state, triggers on every keystroke)
  // ============================================================================
  const handleImperativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setImperativeInput(val);

    if (!val.trim()) {
      setImperativeResults([]);
      setImperativeDisplayQuery('');
      return;
    }

    const logId = addLog('imperative', val);

    searchApiPromise(val).then(res => {
      // Record completion in the log visualizer
      updateLogStatus(logId, 'completed', res.delay);
      
      // Traditional React state assignment without race-condition guards.
      // The state is overwritten in order of request RESOLUTION, not dispatch order.
      setImperativeResults(res.results);
      setImperativeDisplayQuery(res.query);
    });
  };

  // ============================================================================
  // 2. RXJS APPROACH (Debounced, distinct inputs, switched streams)
  // ============================================================================
  const handleRxjsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setRxjsInput(val);
    searchSubject.current.next(val);
  };

  useEffect(() => {
    const subscription = searchSubject.current
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(query => {
          if (!query.trim()) {
            setRxjsResults([]);
            setRxjsDisplayQuery('');
            return EMPTY;
          }

          const logId = addLog('rxjs', query);

          return searchApiRxjs(query, () => {
            updateLogStatus(logId, 'cancelled');
          }).pipe(
            tap({
              next: (res) => {
                updateLogStatus(logId, 'completed', res.delay);
              }
            })
          );
        })
      )
      .subscribe({
        next: (res: SearchResult) => {
          setRxjsResults(res.results);
          setRxjsDisplayQuery(res.query);
        },
        error: err => {
          console.error('RxJS Error:', err);
        },
      });

    return () => subscription.unsubscribe();
  }, [addLog, updateLogStatus]);

  // Helper to detect if imperative view is displaying out-of-sync data
  const isImperativeOutOfSync =
    imperativeInput.trim() !== '' &&
    imperativeDisplayQuery.trim() !== '' &&
    imperativeInput.trim().toLowerCase() !== imperativeDisplayQuery.trim().toLowerCase();

  return (
    <div className="playground-container">
      <header className="playground-header">
        <h1>RxJS vs. Imperative State Playground</h1>
        <p>
          Type quickly in both search bars. Watch the network logs to see how RxJS debounces keystrokes and automatically cancels stale in-flight requests using <code>switchMap</code>.
        </p>
      </header>

      <div className="comparison-grid">
        {/* Left Column: Imperative */}
        <div className="panel imperative-panel">
          <div className="panel-header">
            <h2>Imperative Approach</h2>
            <span className="badge imperative-badge">Vanilla React</span>
          </div>

          <div className="search-wrapper">
            <input
              type="text"
              value={imperativeInput}
              onChange={handleImperativeChange}
              placeholder="Type quickly here..."
              className="search-input"
            />
          </div>

          <div className="panel-stats">
            <span>API Requests Fired:</span>
            <span className="stat-value">{imperativeCount}</span>
          </div>

          <div className="results-section">
            <h3 className="results-title">
              Results for:{' '}
              <span style={{ color: isImperativeOutOfSync ? 'var(--color-imperative)' : 'inherit' }}>
                {imperativeDisplayQuery ? `"${imperativeDisplayQuery}"` : 'None'}
              </span>
              {isImperativeOutOfSync && (
                <span style={{ fontSize: '0.8rem', marginLeft: '0.5rem', display: 'block', color: 'var(--color-imperative)' }}>
                  ⚠️ Out of sync! (Race Condition)
                </span>
              )}
            </h3>

            {imperativeResults.length > 0 ? (
              <ul className="results-list">
                {imperativeResults.map((res, i) => (
                  <li key={i} className="result-item">
                    {res}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="no-results">No results shown.</p>
            )}
          </div>
        </div>

        {/* Right Column: RxJS */}
        <div className="panel rxjs-panel">
          <div className="panel-header">
            <h2>Reactive Approach</h2>
            <span className="badge rxjs-badge">RxJS Observables</span>
          </div>

          <div className="search-wrapper">
            <input
              type="text"
              value={rxjsInput}
              onChange={handleRxjsChange}
              placeholder="Type quickly here..."
              className="search-input"
            />
          </div>

          <div className="panel-stats">
            <span>API Requests Fired:</span>
            <span className="stat-value">{rxjsCount}</span>
          </div>

          <div className="results-section">
            <h3 className="results-title">
              Results for: <span>{rxjsDisplayQuery ? `"${rxjsDisplayQuery}"` : 'None'}</span>
            </h3>

            {rxjsResults.length > 0 ? (
              <ul className="results-list">
                {rxjsResults.map((res, i) => (
                  <li key={i} className="result-item">
                    {res}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="no-results">No results shown.</p>
            )}
          </div>
        </div>
      </div>

      {/* Network Log Visualizer */}
      <div className="visualizer-card">
        <div className="visualizer-header">
          <h3>Live Request Network Log</h3>
          <button onClick={clearLogs} className="clear-btn">
            Clear Logs
          </button>
        </div>

        <div className="log-timeline">
          {logs.length > 0 ? (
            logs.map(log => (
              <div key={log.id} className={`log-entry ${log.status}`}>
                <span className="log-time">{log.time}</span>
                <span className={`log-source source-${log.source}`}>
                  {log.source === 'imperative' ? 'VANILLA' : 'RXJS'}
                </span>
                <span className={`log-status status-${log.status}`}>
                  <span className="status-indicator" />
                  {log.status === 'pending' && <span className="spinner" style={{ marginRight: '0.25rem' }} />}
                  {log.status}
                </span>
                <span className="log-query">Query: "{log.query}"</span>
                <span className="log-latency">
                  {log.latency ? `${log.latency}ms` : '—'}
                </span>
              </div>
            ))
          ) : (
            <p className="no-results" style={{ padding: '3rem 0' }}>
              No request activity logged yet. Start typing in the search inputs above.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
