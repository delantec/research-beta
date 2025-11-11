import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Code, 
  Database, 
  Layers, 
  FileCode,
  Copy,
  Check,
  Search,
  AlertCircle,
  Zap,
  Globe,
  BookOpen,
  Package
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion } from "framer-motion";

export default function Developer() {
  const [user, setUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedCode, setCopiedCode] = useState(null);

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

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // API Endpoints Documentation
  const apiEndpoints = [
    {
      category: "Entity API",
      icon: Database,
      color: "text-blue-600",
      endpoints: [
        {
          name: "List Tickets",
          code: `await base44.entities.Ticket.list('-created_date')`,
          description: "Fetch all tickets sorted by creation date (descending)"
        },
        {
          name: "Filter Tickets",
          code: `await base44.entities.Ticket.filter({ status: 'open' }, '-created_date', 10)`,
          description: "Fetch filtered tickets with sorting and limit"
        },
        {
          name: "Create Ticket",
          code: `await base44.entities.Ticket.create({ title: "Issue", description: "Details", category: "software", priority: "high" })`,
          description: "Create a new ticket record"
        },
        {
          name: "Update Ticket",
          code: `await base44.entities.Ticket.update(ticketId, { status: 'in_progress' })`,
          description: "Update an existing ticket"
        },
        {
          name: "Delete Ticket",
          code: `await base44.entities.Ticket.delete(ticketId)`,
          description: "Delete a ticket permanently"
        },
        {
          name: "Get Schema",
          code: `await base44.entities.Ticket.schema()`,
          description: "Get the JSON schema of the Ticket entity"
        },
        {
          name: "List Comments",
          code: `await base44.entities.Comment.list('-created_date')`,
          description: "Fetch all comments sorted by creation date"
        },
        {
          name: "Create Comment",
          code: `await base44.entities.Comment.create({ ticket_id: id, content: "Response", is_internal: false })`,
          description: "Add a comment to a ticket"
        },
        {
          name: "List Users",
          code: `await base44.entities.User.list('-created_date')`,
          description: "Fetch all users (admin only)"
        },
        {
          name: "Update User Role",
          code: `await base44.entities.User.update(userId, { role: 'admin' })`,
          description: "Change user role (admin only)"
        }
      ]
    },
    {
      category: "Authentication API",
      icon: Globe,
      color: "text-green-600",
      endpoints: [
        {
          name: "Get Current User",
          code: `const user = await base44.auth.me()`,
          description: "Get the currently authenticated user"
        },
        {
          name: "Check Authentication",
          code: `const isAuth = await base44.auth.isAuthenticated()`,
          description: "Check if user is authenticated"
        },
        {
          name: "Update Current User",
          code: `await base44.auth.updateMe({ full_name: "New Name" })`,
          description: "Update current user's profile"
        },
        {
          name: "Logout",
          code: `base44.auth.logout()`,
          description: "Logout and redirect to login page"
        },
        {
          name: "Redirect to Login",
          code: `base44.auth.redirectToLogin('/dashboard')`,
          description: "Redirect to login with next URL"
        }
      ]
    },
    {
      category: "Core Integrations",
      icon: Zap,
      color: "text-purple-600",
      endpoints: [
        {
          name: "Invoke LLM",
          code: `await base44.integrations.Core.InvokeLLM({ prompt: "Analyze this...", response_json_schema: {...} })`,
          description: "Call AI model with structured output"
        },
        {
          name: "Upload File",
          code: `const { file_url } = await base44.integrations.Core.UploadFile({ file })`,
          description: "Upload a file and get public URL"
        },
        {
          name: "Extract Data from File",
          code: `await base44.integrations.Core.ExtractDataFromUploadedFile({ file_url, json_schema })`,
          description: "Extract structured data from uploaded file"
        },
        {
          name: "Send Email",
          code: `await base44.integrations.Core.SendEmail({ to: "user@example.com", subject: "Title", body: "Content" })`,
          description: "Send an email notification"
        },
        {
          name: "Generate Image",
          code: `const { url } = await base44.integrations.Core.GenerateImage({ prompt: "A beautiful sunset" })`,
          description: "Generate AI image from prompt"
        },
        {
          name: "Upload Private File",
          code: `const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file })`,
          description: "Upload file to private storage"
        },
        {
          name: "Create Signed URL",
          code: `const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri })`,
          description: "Generate temporary access URL for private file"
        }
      ]
    }
  ];

  // Code Files Structure
  const codeFiles = [
    {
      category: "Pages",
      icon: FileCode,
      color: "text-cyan-600",
      files: [
        { name: "Dashboard.js", path: "pages/Dashboard.js", description: "Main dashboard with stats and recent tickets" },
        { name: "SubmitTicket.js", path: "pages/SubmitTicket.js", description: "Ticket submission form with file uploads" },
        { name: "MyTickets.js", path: "pages/MyTickets.js", description: "User's personal ticket list with filters" },
        { name: "AllTickets.js", path: "pages/AllTickets.js", description: "Admin view of all system tickets" },
        { name: "TicketDetails.js", path: "pages/TicketDetails.js", description: "Detailed ticket view with comments" },
        { name: "Analytics.js", path: "pages/Analytics.js", description: "Analytics dashboard with charts and reports" },
        { name: "Settings.js", path: "pages/Settings.js", description: "System settings, user management, storage" },
        { name: "Developer.js", path: "pages/Developer.js", description: "Developer documentation and API reference" }
      ]
    },
    {
      category: "Components - Dashboard",
      icon: Layers,
      color: "text-blue-600",
      files: [
        { name: "StatsCard.js", path: "components/dashboard/StatsCard.js", description: "Reusable stats card with gradient" },
        { name: "RecentTickets.js", path: "components/dashboard/RecentTickets.js", description: "Recent tickets list component" },
        { name: "CategoryChart.js", path: "components/dashboard/CategoryChart.js", description: "Bar chart for ticket categories" },
        { name: "PriorityDistribution.js", path: "components/dashboard/PriorityDistribution.js", description: "Pie chart for priorities" }
      ]
    },
    {
      category: "Components - Tickets",
      icon: Layers,
      color: "text-green-600",
      files: [
        { name: "TicketList.js", path: "components/tickets/TicketList.js", description: "Ticket list with cards" }
      ]
    },
    {
      category: "Components - Analytics",
      icon: Layers,
      color: "text-purple-600",
      files: [
        { name: "MonthlyTrends.js", path: "components/analytics/MonthlyTrends.js", description: "Line chart for monthly trends" },
        { name: "ResolutionTime.js", path: "components/analytics/ResolutionTime.js", description: "Resolution time by category" },
        { name: "TechnicianPerformance.js", path: "components/analytics/TechnicianPerformance.js", description: "Staff performance metrics" },
        { name: "StatusOverTime.js", path: "components/analytics/StatusOverTime.js", description: "Status distribution over time" },
        { name: "ReportGenerator.js", path: "components/analytics/ReportGenerator.js", description: "PDF report generation" }
      ]
    },
    {
      category: "Layout & Core",
      icon: Package,
      color: "text-orange-600",
      files: [
        { name: "Layout.js", path: "Layout.js", description: "App layout with sidebar navigation" }
      ]
    },
    {
      category: "Entities",
      icon: Database,
      color: "text-red-600",
      files: [
        { name: "Ticket.json", path: "entities/Ticket.json", description: "Ticket entity schema" },
        { name: "Comment.json", path: "entities/Comment.json", description: "Comment entity schema" },
        { name: "User.json", path: "entities/User.json", description: "User entity schema (built-in)" }
      ]
    }
  ];

  // Technology Stack
  const techStack = [
    { name: "React", version: "18.x", description: "UI framework" },
    { name: "Tailwind CSS", version: "3.x", description: "Utility-first CSS" },
    { name: "shadcn/ui", version: "Latest", description: "Component library" },
    { name: "React Query", version: "Latest", description: "Data fetching & caching" },
    { name: "React Router", version: "6.x", description: "Client-side routing" },
    { name: "Recharts", version: "Latest", description: "Chart library" },
    { name: "Lucide React", version: "Latest", description: "Icon library" },
    { name: "Framer Motion", version: "Latest", description: "Animation library" },
    { name: "date-fns", version: "Latest", description: "Date utilities" },
    { name: "Base44 SDK", version: "Latest", description: "Backend API client" }
  ];

  const filteredEndpoints = apiEndpoints.map(category => ({
    ...category,
    endpoints: category.endpoints.filter(endpoint =>
      endpoint.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      endpoint.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      endpoint.description.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(category => category.endpoints.length > 0);

  const filteredFiles = codeFiles.map(category => ({
    ...category,
    files: category.files.filter(file =>
      file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      file.description.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(category => category.files.length > 0);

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
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
              <Code className="w-10 h-10 text-cyan-500" />
              Developer Documentation
            </h1>
            <p className="text-slate-600 mt-2 text-lg">
              API references, code structure, and technical documentation
            </p>
          </div>
        </motion.div>

        {/* Search Bar */}
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
          <Input
            placeholder="Search API endpoints, files, or documentation..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 border-slate-300 focus:border-cyan-500 focus:ring-cyan-500"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="api" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 lg:w-auto bg-white shadow-md">
            <TabsTrigger value="api" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Globe className="w-4 h-4 mr-2" />
              API Reference
            </TabsTrigger>
            <TabsTrigger value="files" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <FileCode className="w-4 h-4 mr-2" />
              Code Files
            </TabsTrigger>
            <TabsTrigger value="tech" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Package className="w-4 h-4 mr-2" />
              Tech Stack
            </TabsTrigger>
          </TabsList>

          {/* API Reference Tab */}
          <TabsContent value="api" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Alert className="border-cyan-300 bg-cyan-50 mb-6">
                <BookOpen className="h-4 w-4 text-cyan-600" />
                <AlertDescription className="text-cyan-900">
                  <strong>Base44 SDK:</strong> Pre-initialized client available via{' '}
                  <code className="bg-cyan-100 px-2 py-1 rounded">import &#123; base44 &#125; from "@/api/base44Client"</code>
                </AlertDescription>
              </Alert>

              {filteredEndpoints.map((category, idx) => (
                <Card key={idx} className="border-none shadow-xl">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <category.icon className={`w-6 h-6 ${category.color}`} />
                      {category.category}
                      <Badge className="ml-2">{category.endpoints.length} endpoints</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {category.endpoints.map((endpoint, endIdx) => (
                        <div
                          key={endIdx}
                          className="p-4 border border-slate-200 rounded-lg hover:border-cyan-300 transition-colors"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="font-semibold text-slate-900">{endpoint.name}</h3>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(endpoint.code, `${idx}-${endIdx}`)}
                              className="hover:bg-cyan-50"
                            >
                              {copiedCode === `${idx}-${endIdx}` ? (
                                <Check className="w-4 h-4 text-green-600" />
                              ) : (
                                <Copy className="w-4 h-4 text-slate-400" />
                              )}
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 mb-3">{endpoint.description}</p>
                          <div className="bg-slate-900 text-green-400 p-3 rounded-lg overflow-x-auto">
                            <code className="text-sm font-mono">{endpoint.code}</code>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </motion.div>
          </TabsContent>

          {/* Code Files Tab */}
          <TabsContent value="files" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Alert className="border-blue-300 bg-blue-50 mb-6">
                <FileCode className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-900">
                  <strong>Project Structure:</strong> The application follows a modular component-based architecture with{' '}
                  {codeFiles.reduce((sum, cat) => sum + cat.files.length, 0)} files organized by functionality.
                </AlertDescription>
              </Alert>

              {filteredFiles.map((category, idx) => (
                <Card key={idx} className="border-none shadow-xl">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <category.icon className={`w-6 h-6 ${category.color}`} />
                      {category.category}
                      <Badge className="ml-2">{category.files.length} files</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-3">
                      {category.files.map((file, fileIdx) => (
                        <div
                          key={fileIdx}
                          className="flex items-start justify-between p-4 border border-slate-200 rounded-lg hover:border-cyan-300 hover:bg-slate-50 transition-all"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <FileCode className="w-4 h-4 text-slate-500" />
                              <span className="font-mono text-sm font-semibold text-slate-900">
                                {file.name}
                              </span>
                            </div>
                            <p className="text-sm text-slate-600 mb-1">{file.description}</p>
                            <code className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">
                              {file.path}
                            </code>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard(file.path, `file-${idx}-${fileIdx}`)}
                            className="hover:bg-cyan-50"
                          >
                            {copiedCode === `file-${idx}-${fileIdx}` ? (
                              <Check className="w-4 h-4 text-green-600" />
                            ) : (
                              <Copy className="w-4 h-4 text-slate-400" />
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </motion.div>
          </TabsContent>

          {/* Tech Stack Tab */}
          <TabsContent value="tech" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Package className="w-6 h-6 text-cyan-500" />
                    Technology Stack
                    <Badge className="ml-2">{techStack.length} packages</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {techStack.map((tech, idx) => (
                      <div
                        key={idx}
                        className="p-4 border border-slate-200 rounded-lg hover:border-cyan-300 hover:bg-slate-50 transition-all"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h3 className="font-semibold text-slate-900">{tech.name}</h3>
                            <Badge variant="outline" className="mt-1 text-xs">
                              {tech.version}
                            </Badge>
                          </div>
                          <Package className="w-5 h-5 text-cyan-500" />
                        </div>
                        <p className="text-sm text-slate-600">{tech.description}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-purple-50 to-pink-50">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Zap className="w-6 h-6 text-purple-500" />
                    Key Features
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-3">Backend Features</h3>
                      <ul className="space-y-2 text-sm text-slate-700">
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full mt-2" />
                          <span>Real-time data synchronization with React Query</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full mt-2" />
                          <span>Role-based access control (Admin/User)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full mt-2" />
                          <span>File upload & attachment management</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full mt-2" />
                          <span>AI-powered data extraction from files</span>
                        </li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-3">Frontend Features</h3>
                      <ul className="space-y-2 text-sm text-slate-700">
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-2" />
                          <span>Responsive design (mobile & desktop)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-2" />
                          <span>Beautiful animations with Framer Motion</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-2" />
                          <span>Interactive charts & analytics</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-2" />
                          <span>PDF report generation</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}