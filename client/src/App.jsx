import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from './api.js';
import { useAuth } from './AuthContext.jsx';

const incidentStatuses = ['open', 'investigating', 'resolved', 'closed'];
const severities = ['low', 'medium', 'high', 'critical'];
const deploymentStatuses = ['planned', 'in-progress', 'succeeded', 'failed', 'rolled-back'];

const formatLabel = (value = '') => value.replaceAll('-', ' ');

function AuthForm() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark">ID</div>
        <p className="eyebrow">INCIDENT OPERATIONS</p>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">
          {isRegister ? 'Set up an account to track incidents and releases.' : 'Sign in to your operations workspace.'}
        </p>
        <form className="stack-form" onSubmit={submit}>
          {isRegister && (
            <label>
              Name
              <input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          <label>
            Email
            <input
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              type="password"
              minLength={isRegister ? 8 : undefined}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p className="notice error" role="alert">{error}</p>}
          <button className="button primary wide" type="submit" disabled={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to the tracker?'}
          {' '}
          <button
            className="link-button"
            type="button"
            onClick={() => {
              setError('');
              setMode(isRegister ? 'login' : 'register');
            }}
          >
            {isRegister ? 'Sign in' : 'Create account'}
          </button>
        </p>
      </section>
    </main>
  );
}

function RecordForm({ type, record, incidents, onClose, onSaved }) {
  const { token, clearSession } = useAuth();
  const isIncident = type === 'incident';
  const [form, setForm] = useState(() => (isIncident
    ? {
      title: record?.title || '',
      description: record?.description || '',
      affectedService: record?.affectedService || '',
      severity: record?.severity || 'medium',
      status: record?.status || 'open'
    }
    : {
      service: record?.service || '',
      version: record?.version || '',
      environment: record?.environment || '',
      status: record?.status || 'planned',
      incident: record?.incident?._id || record?.incident || ''
    }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const path = isIncident
        ? `/incidents${record ? `/${record._id}` : ''}`
        : `/deployments${record ? `/${record._id}` : ''}`;
      const body = isIncident
        ? form
        : { ...form, incident: form.incident || null };
      await apiRequest(path, {
        method: record ? 'PATCH' : 'POST',
        token,
        body,
        onUnauthorized: clearSession
      });
      await onSaved();
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{isIncident ? 'INCIDENT' : 'DEPLOYMENT'}</p>
            <h2 id="form-title">{record ? `Edit ${type}` : `Create ${type}`}</h2>
          </div>
          <button className="icon-button" aria-label="Close form" type="button" onClick={onClose}>×</button>
        </div>
        <form className="stack-form" onSubmit={submit}>
          {isIncident ? (
            <>
              <label>
                Title
                <input required maxLength={200} value={form.title} onChange={(event) => setField('title', event.target.value)} />
              </label>
              <label>
                Affected service
                <input required value={form.affectedService} onChange={(event) => setField('affectedService', event.target.value)} />
              </label>
              <label>
                Description
                <textarea rows="4" maxLength={5000} value={form.description} onChange={(event) => setField('description', event.target.value)} />
              </label>
              <label>
                Severity
                <select value={form.severity} onChange={(event) => setField('severity', event.target.value)}>
                  {severities.map((severity) => <option key={severity} value={severity}>{formatLabel(severity)}</option>)}
                </select>
              </label>
              {record && (
                <label>
                  Status
                  <select value={form.status} onChange={(event) => setField('status', event.target.value)}>
                    {incidentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
                  </select>
                </label>
              )}
            </>
          ) : (
            <>
              <label>
                Service
                <input required value={form.service} onChange={(event) => setField('service', event.target.value)} />
              </label>
              <label>
                Version
                <input required value={form.version} onChange={(event) => setField('version', event.target.value)} />
              </label>
              <label>
                Environment
                <input required placeholder="production" value={form.environment} onChange={(event) => setField('environment', event.target.value)} />
              </label>
              <label>
                Related incident
                <select value={form.incident} onChange={(event) => setField('incident', event.target.value)}>
                  <option value="">None</option>
                  {incidents.map((incident) => (
                    <option key={incident._id} value={incident._id}>
                      {incident.title}
                    </option>
                  ))}
                </select>
              </label>
              {record && (
                <label>
                  Status
                  <select value={form.status} onChange={(event) => setField('status', event.target.value)}>
                    {deploymentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
          {error && <p className="notice error" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button secondary" type="button" onClick={onClose}>Cancel</button>
            <button className="button primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : record ? 'Save changes' : `Create ${type}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Dashboard() {
  const { user, token, logout, clearSession } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [allIncidents, setAllIncidents] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [incidentFilters, setIncidentFilters] = useState({ status: '', severity: '', service: '' });
  const [deploymentFilters, setDeploymentFilters] = useState({ status: '', environment: '', service: '' });
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const incidentQuery = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(incidentFilters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const query = params.toString();
    return query ? `?${query}` : '';
  }, [incidentFilters]);

  const deploymentQuery = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(deploymentFilters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const query = params.toString();
    return query ? `?${query}` : '';
  }, [deploymentFilters]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incidentResult, allIncidentResult, deploymentResult] = await Promise.all([
        apiRequest(`/incidents${incidentQuery}`, { token, onUnauthorized: clearSession }),
        apiRequest('/incidents', { token, onUnauthorized: clearSession }),
        apiRequest(`/deployments${deploymentQuery}`, { token, onUnauthorized: clearSession })
      ]);
      setIncidents(incidentResult.data);
      setAllIncidents(allIncidentResult.data);
      setDeployments(deploymentResult.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [clearSession, deploymentQuery, incidentQuery, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const changeIncidentStatus = async (incident, status) => {
    try {
      await apiRequest(`/incidents/${incident._id}/status`, {
        method: 'PATCH',
        token,
        body: { status },
        onUnauthorized: clearSession
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const changeDeploymentStatus = async (deployment, status) => {
    try {
      await apiRequest(`/deployments/${deployment._id}/status`, {
        method: 'PATCH',
        token,
        body: { status },
        onUnauthorized: clearSession
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteIncident = async (incident) => {
    if (!window.confirm(`Delete "${incident.title}"?`)) return;
    try {
      await apiRequest(`/incidents/${incident._id}`, {
        method: 'DELETE',
        token,
        onUnauthorized: clearSession
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteDeployment = async (deployment) => {
    if (!window.confirm(`Delete the ${deployment.service} ${deployment.version} deployment?`)) return;
    try {
      await apiRequest(`/deployments/${deployment._id}`, {
        method: 'DELETE',
        token,
        onUnauthorized: clearSession
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="workspace">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Incident tracker home">
          <span className="brand-mark small">ID</span>
          <span>incident<span className="wordmark-light">desk</span></span>
        </a>
        <div className="topbar-user">
          <span className="user-avatar">{(user?.name || user?.email || 'U').slice(0, 1).toUpperCase()}</span>
          <span className="user-name">{user?.name || user?.email}</span>
          <button className="button secondary compact" onClick={logout}>Sign out</button>
        </div>
      </header>

      <section className="page-heading">
        <div>
          <p className="eyebrow">OPERATIONS OVERVIEW</p>
          <h1>Incident tracker</h1>
          <p className="muted">Monitor service health and keep deployments connected to impact.</p>
        </div>
        <button className="button secondary" onClick={refresh} disabled={loading}>Refresh data</button>
      </section>

      {error && <p className="notice error" role="alert">{error}</p>}

      <section className="panel" aria-labelledby="incidents-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">SERVICE HEALTH</p>
            <h2 id="incidents-title">Incidents <span className="count">{incidents.length}</span></h2>
          </div>
          <button className="button primary" onClick={() => setForm({ type: 'incident' })}>New incident</button>
        </div>
        <div className="filters">
          <label>
            Status
            <select
              aria-label="Filter incidents by status"
              value={incidentFilters.status}
              onChange={(event) => setIncidentFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="">All statuses</option>
              {incidentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
            </select>
          </label>
          <label>
            Severity
            <select
              aria-label="Filter incidents by severity"
              value={incidentFilters.severity}
              onChange={(event) => setIncidentFilters((current) => ({ ...current, severity: event.target.value }))}
            >
              <option value="">All severities</option>
              {severities.map((severity) => <option key={severity} value={severity}>{formatLabel(severity)}</option>)}
            </select>
          </label>
          <label className="filter-service">
            Service
            <input
              aria-label="Filter incidents by service"
              placeholder="Any service"
              value={incidentFilters.service}
              onChange={(event) => setIncidentFilters((current) => ({ ...current, service: event.target.value }))}
            />
          </label>
        </div>
        <div className="record-list">
          {loading && <p className="empty-state">Loading incidents…</p>}
          {!loading && incidents.length === 0 && (
            <p className="empty-state">No incidents match these filters. Create one to get started.</p>
          )}
          {incidents.map((incident) => (
            <article className="record-card" key={incident._id}>
              <div className="record-main">
                <div className="record-title-row">
                  <span className={`severity-dot ${incident.severity}`} />
                  <h3>{incident.title}</h3>
                  <span className={`pill severity-${incident.severity}`}>{incident.severity}</span>
                </div>
                <p className="record-meta">{incident.affectedService}{incident.description ? ` · ${incident.description}` : ''}</p>
              </div>
              <div className="record-actions">
                <select
                  aria-label={`Status for ${incident.title}`}
                  value={incident.status}
                  onChange={(event) => changeIncidentStatus(incident, event.target.value)}
                >
                  {incidentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
                </select>
                <button className="button secondary compact" onClick={() => setForm({ type: 'incident', record: incident })}>Edit</button>
                <button className="button danger compact" onClick={() => deleteIncident(incident)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="deployments-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">RELEASE HISTORY</p>
            <h2 id="deployments-title">Deployments <span className="count">{deployments.length}</span></h2>
          </div>
          <button className="button primary" onClick={() => setForm({ type: 'deployment' })}>New deployment</button>
        </div>
        <div className="filters">
          <label>
            Status
            <select
              aria-label="Filter deployments by status"
              value={deploymentFilters.status}
              onChange={(event) => setDeploymentFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="">All statuses</option>
              {deploymentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
            </select>
          </label>
          <label>
            Environment
            <input
              aria-label="Filter deployments by environment"
              placeholder="Any environment"
              value={deploymentFilters.environment}
              onChange={(event) => setDeploymentFilters((current) => ({ ...current, environment: event.target.value }))}
            />
          </label>
          <label className="filter-service">
            Service
            <input
              aria-label="Filter deployments by service"
              placeholder="Any service"
              value={deploymentFilters.service}
              onChange={(event) => setDeploymentFilters((current) => ({ ...current, service: event.target.value }))}
            />
          </label>
        </div>
        <div className="record-list">
          {loading && <p className="empty-state">Loading deployments…</p>}
          {!loading && deployments.length === 0 && (
            <p className="empty-state">No deployments match these filters. Add a release to track it here.</p>
          )}
          {deployments.map((deployment) => (
            <article className="record-card" key={deployment._id}>
              <div className="record-main">
                <div className="record-title-row">
                  <h3>{deployment.service} <span className="version">{deployment.version}</span></h3>
                  <span className={`pill deployment-${deployment.status}`}>{formatLabel(deployment.status)}</span>
                </div>
                <p className="record-meta">
                  {deployment.environment}
                  {deployment.incident && ` · Incident ${deployment.incident.title || deployment.incident}`}
                </p>
              </div>
              <div className="record-actions">
                <select
                  aria-label={`Status for ${deployment.service} ${deployment.version}`}
                  value={deployment.status}
                  onChange={(event) => changeDeploymentStatus(deployment, event.target.value)}
                >
                  {deploymentStatuses.map((status) => <option key={status} value={status}>{formatLabel(status)}</option>)}
                </select>
                <button className="button danger compact" onClick={() => deleteDeployment(deployment)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {form && (
        <RecordForm
          type={form.type}
          record={form.record}
          incidents={allIncidents}
          onClose={() => setForm(null)}
          onSaved={refresh}
        />
      )}
    </main>
  );
}

export default function App() {
  const { user, loading, sessionError, retrySession, clearSession } = useAuth();

  if (loading) {
    return <main className="auth-page"><p className="muted">Restoring your session…</p></main>;
  }
  if (sessionError) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">SESSION CHECK</p>
          <h1>Can’t reach the API</h1>
          <p className="notice error" role="alert">{sessionError}</p>
          <div className="form-actions">
            <button className="button secondary" onClick={clearSession}>Sign in again</button>
            <button className="button primary" onClick={retrySession}>Retry</button>
          </div>
        </section>
      </main>
    );
  }

  return user ? <Dashboard /> : <AuthForm />;
}
