import React, { useRef } from "react";
import { format } from "date-fns";
import { 
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from "recharts";

const COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function ReportGenerator({ tickets, comments, stats, onClose }) {
  const reportRef = useRef(null);

  const handlePrint = () => {
    window.print();
  };

  // Prepare chart data
  const statusData = [
    { name: 'Open', value: stats.open, color: '#f59e0b' },
    { name: 'In Progress', value: stats.inProgress, color: '#3b82f6' },
    { name: 'Resolved/Closed', value: stats.resolved, color: '#10b981' },
  ];

  const categoryData = Object.entries(stats.categoryStats).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }));

  const priorityData = Object.entries(stats.priorityStats).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }));

  // Calculate monthly trends
  const monthlyTrends = React.useMemo(() => {
    const last6Months = {};
    const now = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = format(date, 'MMM yyyy');
      last6Months[key] = { created: 0, resolved: 0 };
    }

    tickets.forEach(ticket => {
      const createdKey = format(new Date(ticket.created_date), 'MMM yyyy');
      if (last6Months[createdKey]) {
        last6Months[createdKey].created++;
      }
      if (ticket.resolved_at) {
        const resolvedKey = format(new Date(ticket.resolved_at), 'MMM yyyy');
        if (last6Months[resolvedKey]) {
          last6Months[resolvedKey].resolved++;
        }
      }
    });

    return Object.entries(last6Months).map(([month, data]) => ({
      month,
      ...data,
    }));
  }, [tickets]);

  return (
    <>
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-report, #printable-report * {
            visibility: visible;
          }
          #printable-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .no-print {
            display: none !important;
          }
          .page-break {
            page-break-before: always;
          }
          @page {
            margin: 1.5cm;
            size: A4;
          }
        }

        #printable-report {
          background: white;
          font-family: 'Segoe UI', system-ui, sans-serif;
          color: #1e293b;
          line-height: 1.6;
        }

        .report-header {
          text-align: center;
          padding: 2rem 0;
          border-bottom: 4px solid #06b6d4;
          margin-bottom: 2rem;
        }

        .report-title {
          font-size: 2.5rem;
          font-weight: bold;
          color: #0f172a;
          margin-bottom: 0.5rem;
        }

        .report-subtitle {
          font-size: 1.25rem;
          color: #64748b;
        }

        .report-meta {
          display: flex;
          justify-content: space-between;
          padding: 1rem;
          background: linear-gradient(to right, #f1f5f9, #e2e8f0);
          border-radius: 8px;
          margin-bottom: 2rem;
          font-size: 0.9rem;
        }

        .section {
          margin-bottom: 3rem;
        }

        .section-title {
          font-size: 1.75rem;
          font-weight: bold;
          color: #0f172a;
          margin-bottom: 1.5rem;
          padding-bottom: 0.5rem;
          border-bottom: 2px solid #06b6d4;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          border: 2px solid #e2e8f0;
          border-radius: 12px;
          padding: 1.5rem;
          text-align: center;
        }

        .stat-value {
          font-size: 2.5rem;
          font-weight: bold;
          color: #06b6d4;
          margin-bottom: 0.5rem;
        }

        .stat-label {
          font-size: 0.9rem;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .chart-container {
          margin: 2rem 0;
          padding: 1.5rem;
          background: #f8fafc;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
        }

        .chart-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #0f172a;
          margin-bottom: 1rem;
          text-align: center;
        }

        .data-table {
          width: 100%;
          border-collapse: collapse;
          margin: 1.5rem 0;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }

        .data-table thead {
          background: linear-gradient(to right, #06b6d4, #0891b2);
          color: white;
        }

        .data-table th {
          padding: 1rem;
          text-align: left;
          font-weight: 600;
          font-size: 0.9rem;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .data-table tbody tr {
          border-bottom: 1px solid #e2e8f0;
        }

        .data-table tbody tr:nth-child(even) {
          background: #f8fafc;
        }

        .data-table tbody tr:hover {
          background: #f1f5f9;
        }

        .data-table td {
          padding: 0.75rem 1rem;
          font-size: 0.9rem;
        }

        .badge {
          display: inline-block;
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 600;
        }

        .badge-open { background: #fef3c7; color: #92400e; }
        .badge-progress { background: #dbeafe; color: #1e40af; }
        .badge-resolved { background: #d1fae5; color: #065f46; }
        .badge-closed { background: #f1f5f9; color: #475569; }
        .badge-low { background: #f1f5f9; color: #475569; }
        .badge-medium { background: #dbeafe; color: #1e40af; }
        .badge-high { background: #fed7aa; color: #9a3412; }
        .badge-urgent { background: #fecaca; color: #991b1b; }

        .summary-table {
          width: 100%;
          margin: 1.5rem 0;
        }

        .summary-row {
          display: flex;
          justify-content: space-between;
          padding: 0.75rem;
          border-bottom: 1px solid #e2e8f0;
        }

        .summary-row:nth-child(even) {
          background: #f8fafc;
        }

        .summary-label {
          font-weight: 600;
          color: #475569;
        }

        .summary-value {
          color: #0f172a;
          font-weight: 500;
        }

        .report-footer {
          margin-top: 3rem;
          padding-top: 2rem;
          border-top: 2px solid #e2e8f0;
          text-align: center;
          color: #64748b;
          font-size: 0.85rem;
        }

        .charts-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 2rem;
          margin: 2rem 0;
        }

        @media print {
          .charts-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Print Button (not printed) */}
      <div className="no-print fixed top-4 right-4 z-50 flex gap-3">
        <button
          onClick={onClose}
          className="bg-slate-600 hover:bg-slate-700 text-white px-6 py-3 rounded-lg shadow-lg font-semibold"
        >
          Close Preview
        </button>
        <button
          onClick={handlePrint}
          className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white px-6 py-3 rounded-lg shadow-lg font-semibold"
        >
          Print / Save as PDF
        </button>
      </div>

      <div id="printable-report" ref={reportRef} className="max-w-[1200px] mx-auto p-8">
        {/* Header */}
        <div className="report-header">
          <div className="report-title">IT Ticketing System</div>
          <div className="report-subtitle">Comprehensive Analytics Report</div>
        </div>

        {/* Meta Information */}
        <div className="report-meta">
          <div>
            <strong>Report Generated:</strong> {format(new Date(), "MMMM d, yyyy 'at' h:mm a")}
          </div>
          <div>
            <strong>Period:</strong> All Time
          </div>
          <div>
            <strong>Total Records:</strong> {stats.total} Tickets
          </div>
        </div>

        {/* Executive Summary */}
        <div className="section">
          <h2 className="section-title">📊 Executive Summary</h2>
          
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total Tickets</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.open}</div>
              <div className="stat-label">Open</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.resolved}</div>
              <div className="stat-label">Resolved</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{stats.avgResolutionHours}h</div>
              <div className="stat-label">Avg Resolution</div>
            </div>
          </div>

          <div className="summary-table">
            <div className="summary-row">
              <span className="summary-label">Total Tickets Submitted</span>
              <span className="summary-value">{stats.total}</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Currently Open</span>
              <span className="summary-value">{stats.open} ({((stats.open / stats.total) * 100 || 0).toFixed(1)}%)</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">In Progress</span>
              <span className="summary-value">{stats.inProgress} ({((stats.inProgress / stats.total) * 100 || 0).toFixed(1)}%)</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Resolved/Closed</span>
              <span className="summary-value">{stats.resolved} ({((stats.resolved / stats.total) * 100 || 0).toFixed(1)}%)</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Average Resolution Time</span>
              <span className="summary-value">{stats.avgResolutionHours} hours</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Total Comments/Updates</span>
              <span className="summary-value">{stats.totalComments}</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Active Technicians</span>
              <span className="summary-value">{Object.keys(stats.technicianStats).length}</span>
            </div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="section page-break">
          <h2 className="section-title">📈 Visual Analytics</h2>
          
          <div className="charts-row">
            <div className="chart-container">
              <div className="chart-title">Status Distribution</div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-container">
              <div className="chart-title">Priority Distribution</div>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {priorityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-container">
            <div className="chart-title">Tickets by Category</div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '12px' }} />
                <YAxis stroke="#64748b" style={{ fontSize: '12px' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#06b6d4" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-container">
            <div className="chart-title">Monthly Trends (Last 6 Months)</div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" stroke="#64748b" style={{ fontSize: '12px' }} />
                <YAxis stroke="#64748b" style={{ fontSize: '12px' }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="created" stroke="#06b6d4" strokeWidth={3} name="Created" />
                <Line type="monotone" dataKey="resolved" stroke="#10b981" strokeWidth={3} name="Resolved" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="section page-break">
          <h2 className="section-title">📂 Category Analysis</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Count</th>
                <th>Percentage</th>
                <th>Visual</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(stats.categoryStats)
                .sort(([,a], [,b]) => b - a)
                .map(([category, count]) => {
                  const percentage = ((count / stats.total) * 100).toFixed(1);
                  return (
                    <tr key={category}>
                      <td style={{ fontWeight: 600 }}>{category.replace(/_/g, ' ').toUpperCase()}</td>
                      <td>{count} tickets</td>
                      <td>{percentage}%</td>
                      <td>
                        <div style={{ 
                          width: `${percentage}%`, 
                          height: '20px', 
                          background: 'linear-gradient(to right, #06b6d4, #0891b2)',
                          borderRadius: '4px',
                          minWidth: '20px'
                        }} />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* Technician Performance */}
        {Object.keys(stats.technicianStats).length > 0 && (
          <div className="section">
            <h2 className="section-title">👥 Technician Performance</h2>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Total Assigned</th>
                  <th>Resolved</th>
                  <th>Pending</th>
                  <th>Success Rate</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(stats.technicianStats)
                  .sort(([,a], [,b]) => b.resolved - a.resolved)
                  .map(([tech, data]) => {
                    const successRate = ((data.resolved / data.total) * 100).toFixed(1);
                    return (
                      <tr key={tech}>
                        <td style={{ fontWeight: 600 }}>{tech}</td>
                        <td>{data.total}</td>
                        <td style={{ color: '#10b981', fontWeight: 600 }}>{data.resolved}</td>
                        <td style={{ color: '#f59e0b', fontWeight: 600 }}>{data.total - data.resolved}</td>
                        <td>{successRate}%</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* Recent Tickets */}
        <div className="section page-break">
          <h2 className="section-title">🎫 Recent Tickets (Last 20)</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Category</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {tickets.slice(0, 20).map(ticket => (
                <tr key={ticket.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                    {ticket.id.substring(0, 8)}
                  </td>
                  <td style={{ fontWeight: 500 }}>{ticket.title}</td>
                  <td>
                    <span className={`badge badge-${ticket.status.replace('_', '')}`}>
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${ticket.priority}`}>
                      {ticket.priority}
                    </span>
                  </td>
                  <td>{ticket.category}</td>
                  <td>{format(new Date(ticket.created_date), 'MMM d, yyyy')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="report-footer">
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>ServiceDesk IT Ticketing System</strong>
          </div>
          <div>
            This report was automatically generated on {format(new Date(), "MMMM d, yyyy 'at' h:mm a")}
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.75rem' }}>
            Page 1 of 1 • Confidential Information
          </div>
        </div>
      </div>
    </>
  );
}