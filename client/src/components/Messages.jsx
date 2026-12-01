import { useEffect, useState, useCallback } from 'react';
import { FiRefreshCw, FiSend, FiInbox } from 'react-icons/fi';
import { api } from '../api.js';

function fmt(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString();
}

export default function Messages() {
  const [tab, setTab] = useState('sent'); // 'sent' | 'inbox'
  const [sent, setSent] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (which) => {
    setError('');
    setLoading(true);
    try {
      if (which === 'sent') {
        const { logs } = await api('/logs/sent');
        setSent(logs);
      } else {
        const { messages } = await api('/logs/inbox');
        setInbox(messages);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  return (
    <div className="messages card">
      <div className="messages-head">
        <div className="msg-tabs">
          <button
            className={tab === 'sent' ? 'msg-tab on' : 'msg-tab'}
            onClick={() => setTab('sent')}
          >
            <FiSend /> Outgoing
          </button>
          <button
            className={tab === 'inbox' ? 'msg-tab on' : 'msg-tab'}
            onClick={() => setTab('inbox')}
          >
            <FiInbox /> Incoming
          </button>
        </div>
        <button className="btn" onClick={() => load(tab)} disabled={loading}>
          <FiRefreshCw className={loading ? 'spin' : ''} /> {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      {tab === 'sent' ? (
        <SentTable rows={sent} loading={loading} />
      ) : (
        <InboxTable rows={inbox} loading={loading} />
      )}
    </div>
  );
}

function SentTable({ rows, loading }) {
  if (!loading && rows.length === 0) {
    return <p className="muted small empty">No sent messages yet.</p>;
  }
  return (
    <div className="table-wrap">
      <table className="log-table">
        <thead>
          <tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">{fmt(r.at)}</td>
              <td>{r.to}</td>
              <td>{r.subject}</td>
              <td>
                {r.status === 'sent' ? (
                  <span className="pill ok">Sent</span>
                ) : (
                  <span className="pill bad" title={r.error || ''}>Failed</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InboxTable({ rows, loading }) {
  if (!loading && rows.length === 0) {
    return <p className="muted small empty">Inbox is empty, or nothing was fetched.</p>;
  }
  return (
    <div className="table-wrap">
      <table className="log-table">
        <thead>
          <tr><th>When</th><th>From</th><th>Subject</th><th></th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.uid} className={r.seen ? '' : 'unseen'}>
              <td className="nowrap">{fmt(r.date)}</td>
              <td title={r.fromAddress}>{r.from}</td>
              <td>{r.subject}</td>
              <td>{!r.seen && <span className="pill new">New</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
