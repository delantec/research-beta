
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Code, 
  Copy,
  Check,
  Search,
  AlertCircle,
  FileCode,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion } from "framer-motion";

// All file contents stored here
const FILE_CONTENTS = {
  'Layout.js': `import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Ticket, Settings, BarChart, Code } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const navItems = [
  { name: "Dashboard", path: "/", icon: Home },
  { name: "My Tickets", path: "/my-tickets", icon: Ticket },
  { name: "All Tickets", path: "/all-tickets", icon: Ticket },
  { name: "Submit Ticket", path: "/submit-ticket", icon: Ticket },
  { name: "Analytics", path: "/analytics", icon: BarChart },
  { name: "Settings", path: "/settings", icon: Settings },
  { name: "Developer", path: "/developer", icon: Code }
];

export default function Layout({ children }) {
  const location = useLocation();

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-4 hidden md:flex flex-col">
        <div className="text-2xl font-bold mb-6 text-cyan-400">Base44 App</div>
        <nav className="flex-1">
          <ul className="space-y-2">
            {navItems.map((item) => (
              <li key={item.name}>
                <Link
                  to={item.path}
                  className={\`flex items-center p-2 rounded-lg transition-colors \${
                    location.pathname === item.path
                      ? "bg-cyan-600 text-white"
                      : "hover:bg-slate-700 text-slate-300"
                  }\`}
                >
                  <item.icon className="w-5 h-5 mr-3" />
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto pt-4 border-t border-slate-700">
          <div className="flex items-center space-x-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback>JD</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium">John Doe</p>
              <p className="text-xs text-slate-400">Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col">
        {/* Header for mobile */}
        <header className="bg-white shadow-sm p-4 md:hidden flex items-center justify-between">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <div className="text-2xl font-bold mb-6 text-cyan-400">Base44 App</div>
              <nav className="flex-1">
                <ul className="space-y-2">
                  {navItems.map((item) => (
                    <li key={item.name}>
                      <Link
                        to={item.path}
                        className={\`flex items-center p-2 rounded-lg transition-colors \${
                          location.pathname === item.path
                            ? "bg-cyan-600 text-white"
                            : "hover:bg-slate-200 text-slate-700"
                        }\`}
                      >
                        <item.icon className="w-5 h-5 mr-3" />
                        {item.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </SheetContent>
          </Sheet>
          <div className="text-lg font-semibold text-slate-800">Dashboard</div>
          <Avatar className="h-8 w-8">
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
        </header>

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
`,
  'pages/Dashboard.js': `import React, { useState, useEffect } from "react";
// ... rest of Dashboard.js content
export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    // Simulate data fetching
    setTimeout(() => {
      setData({
        totalTickets: 120,
        openTickets: 45,
        closedTickets: 75,
        categories: {
          software: 60,
          hardware: 30,
          network: 20,
          other: 10
        }
      });
    }, 1000);
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
      {data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Tickets" value={data.totalTickets} />
          <StatsCard title="Open Tickets" value={data.openTickets} />
          <StatsCard title="Closed Tickets" value={data.closedTickets} />
          <StatsCard title="Categories" value={Object.keys(data.categories).length} />
        </div>
      ) : (
        <p>Loading dashboard data...</p>
      )}
    </div>
  );
}`,
  'pages/SubmitTicket.js': 'import React from "react";\n// Content for SubmitTicket.js\nexport default function SubmitTicket() {\n  return <div>Submit New Ticket Form</div>;\n}',
  'pages/MyTickets.js': 'import React from "react";\n// Content for MyTickets.js\nexport default function MyTickets() {\n  return <div>List of My Tickets</div>;\n}',
  'pages/AllTickets.js': 'import React from "react";\n// Content for AllTickets.js\nexport default function AllTickets() {\n  return <div>List of All Tickets (Admin View)</div>;\n}',
  'pages/TicketDetails.js': 'import React from "react";\n// Content for TicketDetails.js\nexport default function TicketDetails() {\n  return <div>Ticket Details Page</div>;\n}',
  'pages/Analytics.js': 'import React from "react";\n// Content for Analytics.js\nexport default function Analytics() {\n  return <div>Analytics Dashboard</div>;\n}',
  'pages/Settings.js': 'import React from "react";\n// Content for Settings.js\nexport default function Settings() {\n  return <div>Application Settings</div>;\n}',
  'pages/Developer.js': `import React from "react";
// This is the current Developer.js file itself.
// Its content would be quite large, so a simplified placeholder is used here.
// In a real editor, this would contain the actual source code of this file.
export default function Developer() {
  return (
    <div>
      <h1>Developer Documentation & Code Editor</h1>
      <p>This page provides API references, code structure, and a code editor.</p>
      <p>The code you are currently viewing is in 'pages/Developer.js'.</p>
    </div>
  );
}`,
  'components/dashboard/StatsCard.js': 'import React from "react";\n// Component code for StatsCard.js\nexport default function StatsCard({ title, value }) {\n  return (\n    <div className="bg-white p-4 rounded-lg shadow">\n      <h3 className="text-lg font-semibold">{title}</h3>\n      <p className="text-2xl font-bold">{value}</p>\n    </div>\n  );\n}',
  'components/dashboard/RecentTickets.js': 'import React from "react";\n// Component code for RecentTickets.js\nexport default function RecentTickets() {\n  return <div>Recent Tickets List</div>;\n}',
  'components/dashboard/CategoryChart.js': 'import React from "react";\n// Component code for CategoryChart.js\nexport default function CategoryChart() {\n  return <div>Ticket Category Bar Chart</div>;\n}',
  'components/dashboard/PriorityDistribution.js': 'import React from "react";\n// Component code for PriorityDistribution.js\nexport default function PriorityDistribution() {\n  return <div>Ticket Priority Pie Chart</div>;\n}',
  'components/tickets/TicketList.js': 'import React from "react";\n// Component code for TicketList.js\nexport default function TicketList() {\n  return <div>Generic Ticket List Component</div>;\n}',
  'components/analytics/MonthlyTrends.js': 'import React from "react";\n// Component code for MonthlyTrends.js\nexport default function MonthlyTrends() {\n  return <div>Monthly Trends Line Chart</div>;\n}',
  'components/analytics/ResolutionTime.js': 'import React from "react";\n// Component code for ResolutionTime.js\nexport default function ResolutionTime() {\n  return <div>Resolution Time by Category Report</div>;\n}',
  'components/analytics/TechnicianPerformance.js': 'import React from "react";\n// Component code for TechnicianPerformance.js\nexport default function TechnicianPerformance() {\n  return <div>Technician Performance Metrics</div>;\n}',
  'components/analytics/StatusOverTime.js': 'import React from "react";\n// Component code for StatusOverTime.js\nexport default function StatusOverTime() {\n  return <div>Status Distribution Over Time Chart</div>;\n}',
  'components/analytics/ReportGenerator.js': 'import React from "react";\n// Component code for ReportGenerator.js\nexport default function ReportGenerator() {\n  return <div>PDF Report Generator Tool</div>;\n}',
  'entities/Ticket.json': JSON.stringify({ name: 'Ticket', type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, status: { type: 'string', enum: ['open', 'in_progress', 'closed'] } } }, null, 2),
  'entities/Comment.json': JSON.stringify({ name: 'Comment', type: 'object', properties: { id: { type: 'string' }, ticket_id: { type: 'string' }, content: { type: 'string' }, created_by: { type: 'string' } } }, null, 2),
};

export default function Developer() {
  const [user, setUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState({
    pages: true,
    components: true, // Start components expanded for better visibility
    entities: true
  });

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const isStaff = user?.role === 'admin';

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const toggleFolder = (folder) => {
    setExpandedFolders(prev => ({ ...prev, [folder]: !prev[folder] }));
  };

  // File structure
  const fileStructure = {
    root: [
      { name: 'Layout.js', type: 'file', path: 'Layout.js' }
    ],
    pages: [
      { name: 'Dashboard.js', type: 'file', path: 'pages/Dashboard.js' },
      { name: 'SubmitTicket.js', type: 'file', path: 'pages/SubmitTicket.js' },
      { name: 'MyTickets.js', type: 'file', path: 'pages/MyTickets.js' },
      { name: 'AllTickets.js', type: 'file', path: 'pages/AllTickets.js' },
      { name: 'TicketDetails.js', type: 'file', path: 'pages/TicketDetails.js' },
      { name: 'Analytics.js', type: 'file', path: 'pages/Analytics.js' },
      { name: 'Settings.js', type: 'file', path: 'pages/Settings.js' },
      { name: 'Developer.js', type: 'file', path: 'pages/Developer.js' }
    ],
    'components/dashboard': [
      { name: 'StatsCard.js', type: 'file', path: 'components/dashboard/StatsCard.js' },
      { name: 'RecentTickets.js', type: 'file', path: 'components/dashboard/RecentTickets.js' },
      { name: 'CategoryChart.js', type: 'file', path: 'components/dashboard/CategoryChart.js' },
      { name: 'PriorityDistribution.js', type: 'file', path: 'components/dashboard/PriorityDistribution.js' }
    ],
    'components/tickets': [
      { name: 'TicketList.js', type: 'file', path: 'components/tickets/TicketList.js' }
    ],
    'components/analytics': [
      { name: 'MonthlyTrends.js', type: 'file', path: 'components/analytics/MonthlyTrends.js' },
      { name: 'ResolutionTime.js', type: 'file', path: 'components/analytics/ResolutionTime.js' },
      { name: 'TechnicianPerformance.js', type: 'file', path: 'components/analytics/TechnicianPerformance.js' },
      { name: 'StatusOverTime.js', type: 'file', path: 'components/analytics/StatusOverTime.js' },
      { name: 'ReportGenerator.js', type: 'file', path: 'components/analytics/ReportGenerator.js' }
    ],
    entities: [
      { name: 'Ticket.json', type: 'file', path: 'entities/Ticket.json' },
      { name: 'Comment.json', type: 'file', path: 'entities/Comment.json' }
    ]
  };

  const filteredFiles = () => {
    if (!searchTerm) return fileStructure;
    
    const filtered = {};
    Object.keys(fileStructure).forEach(folder => {
      const matchingFiles = fileStructure[folder].filter(file => 
        file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        file.path.toLowerCase().includes(searchTerm.toLowerCase())
      );
      if (matchingFiles.length > 0) {
        filtered[folder] = matchingFiles;
      }
    });
    return filtered;
  };

  const getFileContent = (filePath) => {
    // In a real implementation, this would fetch actual file content from a server.
    // For this example, we use the predefined FILE_CONTENTS object.
    return FILE_CONTENTS[filePath] || `// No content found for ${filePath}\n// This file might be dynamically generated or not yet implemented.`;
  };

  const handleFileSelect = (file) => {
    const content = getFileContent(file.path);
    setSelectedFile({ ...file, content });
    setCopiedCode(false); // Reset copy status for new file
  };

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
        <div className="max-w-7xl mx-auto">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You don't have permission to access this page. Only administrators can access developer tools.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <Code className="w-10 h-10 text-cyan-500" />
                Code Editor
              </h1>
              <p className="text-slate-600 mt-2 text-lg">
                View, edit, and copy application source code
              </p>
            </div>
            <Badge className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white px-4 py-2 text-sm">
              {Object.values(fileStructure).flat().length} Files
            </Badge>
          </div>

          {/* Search Bar */}
          <div className="relative max-w-xl">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              placeholder="Search files..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 border-slate-300 focus:border-cyan-500 focus:ring-cyan-500"
            />
          </div>
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* File Browser Sidebar */}
          <Card className="lg:col-span-1 border-none shadow-xl max-h-[80vh] overflow-y-auto">
            <CardHeader className="border-b border-slate-100 sticky top-0 bg-white z-10">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Folder className="w-4 h-4 text-cyan-500" />
                File Explorer
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="space-y-1">
                {/* Root Files */}
                {filteredFiles().root?.map((file) => (
                  <button
                    key={file.path}
                    onClick={() => handleFileSelect(file)}
                    className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                      selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-700'
                    }`}
                  >
                    <FileCode className="w-4 h-4 flex-shrink-0" />
                    <span className="text-sm font-mono truncate">{file.name}</span>
                  </button>
                ))}

                {/* Pages Folder */}
                {Object.keys(filteredFiles()).includes('pages') && (
                  <div>
                    <button
                      onClick={() => toggleFolder('pages')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2 text-slate-700 font-semibold"
                    >
                      {expandedFolders.pages ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <FolderOpen className="w-4 h-4 text-blue-500" />
                      <span className="text-sm">pages</span>
                      <Badge className="ml-auto text-xs">{filteredFiles().pages.length}</Badge>
                    </button>
                    {expandedFolders.pages && (
                      <div className="ml-6 mt-1 space-y-1">
                        {filteredFiles().pages.map((file) => (
                          <button
                            key={file.path}
                            onClick={() => handleFileSelect(file)}
                            className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                              selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-600'
                            }`}
                          >
                            <FileCode className="w-4 h-4 flex-shrink-0" />
                            <span className="text-sm font-mono truncate">{file.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Components Folder */}
                {(Object.keys(filteredFiles()).some(key => key.startsWith('components/'))) && (
                  <div>
                    <button
                      onClick={() => toggleFolder('components')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2 text-slate-700 font-semibold"
                    >
                      {expandedFolders.components ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <FolderOpen className="w-4 h-4 text-purple-500" />
                      <span className="text-sm">components</span>
                    </button>
                    {expandedFolders.components && (
                      <div className="ml-6 mt-1 space-y-2">
                        {/* Dashboard Components */}
                        {filteredFiles()['components/dashboard'] && (
                          <div>
                            <div className="text-xs font-semibold text-slate-500 px-3 py-1">dashboard</div>
                            {filteredFiles()['components/dashboard'].map((file) => (
                              <button
                                key={file.path}
                                onClick={() => handleFileSelect(file)}
                                className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                                  selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-600'
                                }`}
                              >
                                <FileCode className="w-4 h-4 flex-shrink-0" />
                                <span className="text-sm font-mono truncate">{file.name}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Tickets Components */}
                        {filteredFiles()['components/tickets'] && (
                          <div>
                            <div className="text-xs font-semibold text-slate-500 px-3 py-1">tickets</div>
                            {filteredFiles()['components/tickets'].map((file) => (
                              <button
                                key={file.path}
                                onClick={() => handleFileSelect(file)}
                                className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                                  selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-600'
                                }`}
                              >
                                <FileCode className="w-4 h-4 flex-shrink-0" />
                                <span className="text-sm font-mono truncate">{file.name}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Analytics Components */}
                        {filteredFiles()['components/analytics'] && (
                          <div>
                            <div className="text-xs font-semibold text-slate-500 px-3 py-1">analytics</div>
                            {filteredFiles()['components/analytics'].map((file) => (
                              <button
                                key={file.path}
                                onClick={() => handleFileSelect(file)}
                                className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                                  selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-600'
                                }`}
                              >
                                <FileCode className="w-4 h-4 flex-shrink-0" />
                                <span className="text-sm font-mono truncate">{file.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Entities Folder */}
                {Object.keys(filteredFiles()).includes('entities') && (
                  <div>
                    <button
                      onClick={() => toggleFolder('entities')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2 text-slate-700 font-semibold"
                    >
                      {expandedFolders.entities ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <FolderOpen className="w-4 h-4 text-green-500" />
                      <span className="text-sm">entities</span>
                      <Badge className="ml-auto text-xs">{filteredFiles().entities.length}</Badge>
                    </button>
                    {expandedFolders.entities && (
                      <div className="ml-6 mt-1 space-y-1">
                        {filteredFiles().entities.map((file) => (
                          <button
                            key={file.path}
                            onClick={() => handleFileSelect(file)}
                            className={`w-full text-left px-3 py-2 rounded-lg hover:bg-cyan-50 transition-colors flex items-center gap-2 ${
                              selectedFile?.path === file.path ? 'bg-cyan-100 text-cyan-700' : 'text-slate-600'
                            }`}
                          >
                            <FileCode className="w-4 h-4 flex-shrink-0" />
                            <span className="text-sm font-mono truncate">{file.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Code Editor */}
          <Card className="lg:col-span-3 border-none shadow-xl">
            <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
              {selectedFile ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCode className="w-5 h-5 text-cyan-500" />
                    <CardTitle className="text-slate-900 font-mono text-lg">{selectedFile.path}</CardTitle>
                  </div>
                  <Button
                    onClick={() => copyToClipboard(selectedFile.content || '')}
                    variant="outline"
                    size="sm"
                    className="hover:bg-cyan-50 border-cyan-300"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4 mr-2 text-green-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Code
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <CardTitle className="text-slate-500">Select a file to view</CardTitle>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {selectedFile ? (
                <div className="relative">
                  <pre className="bg-slate-900 text-green-400 p-6 overflow-x-auto font-mono text-sm leading-relaxed max-h-[70vh] overflow-y-auto">
                    <code>{selectedFile.content || 'Loading...'}</code>
                  </pre>
                  <div className="absolute top-2 right-2 text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded">
                    Lines: {(selectedFile.content || '').split('\n').length}
                  </div>
                </div>
              ) : (
                <div className="h-[70vh] flex flex-col items-center justify-center text-center p-12">
                  <div className="w-20 h-20 bg-gradient-to-br from-cyan-100 to-blue-100 rounded-2xl flex items-center justify-center mb-4">
                    <Code className="w-10 h-10 text-cyan-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">No File Selected</h3>
                  <p className="text-slate-600 max-w-md">
                    Select a file from the file explorer on the left to view and edit its source code.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
