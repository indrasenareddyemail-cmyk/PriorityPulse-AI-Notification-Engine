import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Clock, 
  XCircle, 
  Activity, 
  Settings, 
  History, 
  Send, 
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LogEntry {
  id: number;
  user_id: string;
  event_type: string;
  title: string;
  source: string;
  decision: 'NOW' | 'LATER' | 'NEVER';
  reason: string;
  timestamp: string;
}

interface Rule {
  id: number;
  event_type: string;
  source: string;
  action: string;
  description: string;
}

interface Metrics {
  total: { count: number };
  now: { count: number };
  later: { count: number };
  never: { count: number };
}

export default function App() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'rules' | 'simulator'>('dashboard');
  
  // Simulator state
  const [simEvent, setSimEvent] = useState({
    user_id: 'user_123',
    event_type: 'message',
    title: 'New message from Alice',
    source: 'chat_app',
    priority_hint: 'medium'
  });
  const [isSimulating, setIsSimulating] = useState(false);

  const fetchData = async () => {
    try {
      const [logsRes, rulesRes, metricsRes] = await Promise.all([
        fetch('/api/history'),
        fetch('/api/rules'),
        fetch('/api/metrics')
      ]);
      setLogs(await logsRes.json());
      setRules(await rulesRes.json());
      setMetrics(await metricsRes.json());
    } catch (err) {
      console.error('Failed to fetch data', err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSimulate = async () => {
    setIsSimulating(true);
    try {
      await fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(simEvent)
      });
      fetchData();
    } catch (err) {
      console.error('Simulation failed', err);
    } finally {
      setIsSimulating(false);
    }
  };

  const getDecisionColor = (decision: string) => {
    switch (decision) {
      case 'NOW': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'LATER': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'NEVER': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
      default: return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    }
  };

  const getDecisionIcon = (decision: string) => {
    switch (decision) {
      case 'NOW': return <CheckCircle2 className="w-4 h-4" />;
      case 'LATER': return <Clock className="w-4 h-4" />;
      case 'NEVER': return <XCircle className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-200 font-sans selection:bg-indigo-500/30">
      {/* Navigation */}
      <nav className="border-b border-white/5 bg-black/20 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-white">PriorityPulse</span>
          </div>
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'dashboard' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Dashboard
            </button>
            <button 
              onClick={() => setActiveTab('rules')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'rules' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Rules
            </button>
            <button 
              onClick={() => setActiveTab('simulator')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'simulator' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Simulator
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              {/* Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Events', value: metrics?.total.count || 0, icon: BarChart3, color: 'text-indigo-400' },
                  { label: 'Sent Now', value: metrics?.now.count || 0, icon: CheckCircle2, color: 'text-emerald-400' },
                  { label: 'Deferred', value: metrics?.later.count || 0, icon: Clock, color: 'text-amber-400' },
                  { label: 'Suppressed', value: metrics?.never.count || 0, icon: XCircle, color: 'text-rose-400' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white/5 border border-white/10 p-5 rounded-2xl hover:border-white/20 transition-colors group">
                    <div className="flex items-center justify-between mb-3">
                      <stat.icon className={`w-5 h-5 ${stat.color}`} />
                      <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">Live</span>
                    </div>
                    <div className="text-3xl font-bold text-white mb-1">{stat.value}</div>
                    <div className="text-sm text-slate-400">{stat.label}</div>
                  </div>
                ))}
              </div>

              {/* Recent Logs */}
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-400" />
                    <h2 className="font-semibold text-white">Decision Audit Logs</h2>
                  </div>
                  <span className="text-xs text-slate-500">Auto-refreshing every 5s</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-xs font-mono text-slate-500 uppercase tracking-wider border-b border-white/5">
                        <th className="px-6 py-4 font-medium">Timestamp</th>
                        <th className="px-6 py-4 font-medium">User</th>
                        <th className="px-6 py-4 font-medium">Event</th>
                        <th className="px-6 py-4 font-medium">Decision</th>
                        <th className="px-6 py-4 font-medium">Reasoning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {logs.map((log) => (
                        <tr key={log.id} className="hover:bg-white/[0.02] transition-colors group">
                          <td className="px-6 py-4 text-xs font-mono text-slate-500">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="px-6 py-4 text-sm font-medium text-slate-300">
                            {log.user_id}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-white">{log.title}</div>
                            <div className="text-xs text-slate-500">{log.event_type} • {log.source}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${getDecisionColor(log.decision)}`}>
                              {getDecisionIcon(log.decision)}
                              {log.decision}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-400 max-w-xs truncate" title={log.reason}>
                            {log.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'rules' && (
            <motion.div 
              key="rules"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Configurable Rules</h2>
                  <p className="text-slate-400 mt-1">Define how specific events should be handled without code changes.</p>
                </div>
                <button className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-indigo-500/20">
                  <Settings className="w-4 h-4" />
                  Add New Rule
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rules.map((rule) => (
                  <div key={rule.id} className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:border-white/20 transition-all group relative overflow-hidden">
                    <div className={`absolute top-0 right-0 w-1 h-full ${getDecisionColor(rule.action).split(' ')[0].replace('text', 'bg')}`} />
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="text-xs font-mono text-indigo-400 uppercase mb-1">{rule.event_type || 'Global'}</div>
                        <h3 className="text-lg font-semibold text-white">{rule.source || 'All Sources'}</h3>
                      </div>
                      <div className={`px-3 py-1 rounded-lg text-xs font-bold border ${getDecisionColor(rule.action)}`}>
                        {rule.action}
                      </div>
                    </div>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {rule.description}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'simulator' && (
            <motion.div 
              key="simulator"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-2xl mx-auto"
            >
              <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-8">
                <div className="text-center">
                  <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-500/30">
                    <Send className="w-8 h-8 text-indigo-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">Event Simulator</h2>
                  <p className="text-slate-400 mt-2">Trigger a notification event to test the prioritization engine logic.</p>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-slate-500 uppercase tracking-wider">User ID</label>
                    <input 
                      type="text" 
                      value={simEvent.user_id}
                      onChange={(e) => setSimEvent({...simEvent, user_id: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-mono text-slate-500 uppercase tracking-wider">Event Type</label>
                      <select 
                        value={simEvent.event_type}
                        onChange={(e) => setSimEvent({...simEvent, event_type: e.target.value})}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                      >
                        <option value="message">Message</option>
                        <option value="system_alert">System Alert</option>
                        <option value="marketing">Marketing</option>
                        <option value="reminder">Reminder</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-mono text-slate-500 uppercase tracking-wider">Priority Hint</label>
                      <select 
                        value={simEvent.priority_hint}
                        onChange={(e) => setSimEvent({...simEvent, priority_hint: e.target.value})}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors appearance-none"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-slate-500 uppercase tracking-wider">Message Title</label>
                    <input 
                      type="text" 
                      value={simEvent.title}
                      onChange={(e) => setSimEvent({...simEvent, title: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <button 
                  onClick={handleSimulate}
                  disabled={isSimulating}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-4 rounded-2xl font-bold text-lg transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3"
                >
                  {isSimulating ? (
                    <Activity className="w-6 h-6 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Dispatch Event
                    </>
                  )}
                </button>

                <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
                  <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-200/70">
                    Note: Dispatching identical events within 5 minutes will trigger the deduplication engine (NEVER). Sending more than 5 events per hour for the same user will trigger alert fatigue suppression (LATER).
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Background Decorative Elements */}
      <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-600/5 blur-[120px] rounded-full" />
      </div>
    </div>
  );
}
