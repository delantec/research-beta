import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Upload, X, ArrowLeft, Send } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion } from "framer-motion";

const categories = [
  { value: "hardware", label: "Hardware Issue", icon: "🖥️" },
  { value: "software", label: "Software Issue", icon: "💿" },
  { value: "network", label: "Network/Internet", icon: "🌐" },
  { value: "access", label: "Access/Permissions", icon: "🔐" },
  { value: "email", label: "Email Issue", icon: "📧" },
  { value: "other", label: "Other", icon: "📋" },
];

const priorities = [
  { value: "low", label: "Low - Can wait", color: "text-slate-600" },
  { value: "medium", label: "Medium - Normal", color: "text-blue-600" },
  { value: "high", label: "High - Important", color: "text-orange-600" },
  { value: "urgent", label: "Urgent - Critical", color: "text-red-600" },
];

export default function SubmitTicket() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "",
    priority: "medium",
  });
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(prev => [...prev, ...selectedFiles]);
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    
    if (!formData.title || !formData.description || !formData.category) {
      setError("Please fill in all required fields");
      return;
    }

    setSubmitting(true);

    try {
      // Upload files if any
      const attachment_urls = [];
      if (files.length > 0) {
        setUploading(true);
        for (const file of files) {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          attachment_urls.push(file_url);
        }
        setUploading(false);
      }

      // Create ticket
      await base44.entities.Ticket.create({
        ...formData,
        attachment_urls,
      });

      navigate(createPageUrl("MyTickets"));
    } catch (err) {
      setError("Failed to submit ticket. Please try again.");
      console.error(err);
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Header */}
          <div className="mb-8">
            <Button
              variant="ghost"
              onClick={() => navigate(createPageUrl("Dashboard"))}
              className="mb-4 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Submit a Ticket</h1>
            <p className="text-slate-600 mt-2 text-lg">
              Report an issue and our IT team will get back to you shortly
            </p>
          </div>

          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Card className="border-none shadow-2xl bg-white">
            <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-cyan-50/50 to-blue-50/50">
              <CardTitle className="flex items-center gap-2 text-slate-900">
                <AlertCircle className="w-5 h-5 text-cyan-500" />
                Ticket Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Title */}
                <div className="space-y-2">
                  <Label htmlFor="title" className="text-slate-700 font-semibold">
                    Issue Title *
                  </Label>
                  <Input
                    id="title"
                    placeholder="Brief summary of the problem"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="border-slate-300 focus:border-cyan-500 focus:ring-cyan-500"
                    required
                  />
                </div>

                {/* Category and Priority */}
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="category" className="text-slate-700 font-semibold">
                      Category *
                    </Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
                      required
                    >
                      <SelectTrigger className="border-slate-300 focus:border-cyan-500 focus:ring-cyan-500">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            <span className="flex items-center gap-2">
                              <span>{cat.icon}</span>
                              {cat.label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="priority" className="text-slate-700 font-semibold">
                      Priority *
                    </Label>
                    <Select
                      value={formData.priority}
                      onValueChange={(value) => setFormData({ ...formData, priority: value })}
                      required
                    >
                      <SelectTrigger className="border-slate-300 focus:border-cyan-500 focus:ring-cyan-500">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {priorities.map((priority) => (
                          <SelectItem key={priority.value} value={priority.value}>
                            <span className={priority.color}>{priority.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description" className="text-slate-700 font-semibold">
                    Description *
                  </Label>
                  <Textarea
                    id="description"
                    placeholder="Describe the issue in detail. Include any error messages, steps to reproduce, etc."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="min-h-32 border-slate-300 focus:border-cyan-500 focus:ring-cyan-500"
                    required
                  />
                </div>

                {/* File Upload */}
                <div className="space-y-2">
                  <Label className="text-slate-700 font-semibold">
                    Attachments (optional)
                  </Label>
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 hover:border-cyan-400 transition-colors">
                    <input
                      type="file"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                      id="file-upload"
                      accept="image/*,.pdf,.doc,.docx"
                    />
                    <label
                      htmlFor="file-upload"
                      className="flex flex-col items-center cursor-pointer"
                    >
                      <Upload className="w-8 h-8 text-slate-400 mb-2" />
                      <span className="text-sm text-slate-600 font-medium">
                        Click to upload files
                      </span>
                      <span className="text-xs text-slate-500 mt-1">
                        Images, PDFs, or documents
                      </span>
                    </label>
                  </div>

                  {files.length > 0 && (
                    <div className="space-y-2 mt-4">
                      {files.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                        >
                          <span className="text-sm text-slate-700 truncate flex-1">
                            {file.name}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFile(index)}
                            className="hover:bg-red-50 hover:text-red-600"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Submit Button */}
                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(createPageUrl("Dashboard"))}
                    disabled={submitting || uploading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting || uploading}
                    className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg shadow-cyan-500/30"
                  >
                    {uploading ? (
                      "Uploading files..."
                    ) : submitting ? (
                      "Submitting..."
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Submit Ticket
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}