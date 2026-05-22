import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const FIELD_GROUPS = [
  {
    key: "content_delivery",
    label: "Content Delivery",
    color: "text-indigo-600 dark:text-indigo-400",
    fields: [
      "content_id", "content_type", "content_duration", "publish_timestamp",
      "delivery_timestamp", "sequence_position", "feed_position",
      "total_items_served_per_session", "items_served_per_minute",
      "autoplay_enabled_flag", "content_loop_flag"
    ]
  },
  {
    key: "session_behavior",
    label: "Session Behavior",
    color: "text-violet-600 dark:text-violet-400",
    fields: [
      "session_id", "session_start_timestamp", "session_end_timestamp",
      "total_session_duration", "total_items_viewed", "average_watch_time_per_item",
      "completion_rate_per_item", "skip_rate_per_item", "scroll_event_count",
      "repeat_view_count", "session_return_frequency"
    ]
  },
  {
    key: "engagement",
    label: "Engagement",
    color: "text-pink-600 dark:text-pink-400",
    fields: [
      "like_count", "comment_count", "share_count", "save_count", "rewatch_count",
      "click_through_rate", "engagement_rate_per_item", "interaction_timestamp",
      "engagement_events_per_session", "total_engagements_per_user"
    ]
  },
  {
    key: "recommendation_system",
    label: "Recommendation System",
    color: "text-cyan-600 dark:text-cyan-400",
    fields: [
      "recommendation_id", "recommendation_timestamp", "time_between_recommendations",
      "next_content_load_time", "algorithm_refresh_rate", "content_category",
      "category_transition_frequency", "personalization_flag", "ranking_score",
      "content_priority_level"
    ]
  },
  {
    key: "notification_reengagement",
    label: "Notification & Reengagement",
    color: "text-amber-600 dark:text-amber-400",
    fields: [
      "notification_id", "notification_type", "notification_timestamp",
      "notification_frequency_per_day", "time_between_notifications",
      "notification_click_rate", "notification_response_time",
      "reengagement_event_flag", "user_return_after_notification"
    ]
  },
  {
    key: "interaction_interface",
    label: "Interaction & Interface Behavior",
    color: "text-emerald-600 dark:text-emerald-400",
    fields: [
      "interaction_event_id", "interaction_type", "click_count", "tap_count",
      "swipe_count", "scroll_depth", "interruption_event_flag",
      "modal_or_popup_trigger_flag", "autoplay_trigger_count",
      "required_actions_per_session"
    ]
  }
];

export default function FieldSelector({ selectedFields, onChange }) {
  const toggle = (field) => {
    if (selectedFields.includes(field)) {
      onChange(selectedFields.filter(f => f !== field));
    } else {
      onChange([...selectedFields, field]);
    }
  };

  const toggleGroup = (group) => {
    const allSelected = group.fields.every(f => selectedFields.includes(f));
    if (allSelected) {
      onChange(selectedFields.filter(f => !group.fields.includes(f)));
    } else {
      const toAdd = group.fields.filter(f => !selectedFields.includes(f));
      onChange([...selectedFields, ...toAdd]);
    }
  };

  const selectAll = () => {
    const all = FIELD_GROUPS.flatMap(g => g.fields);
    onChange(all);
  };

  const clearAll = () => onChange([]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-2">
        <button onClick={selectAll} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium">Select All</button>
        <span className="text-slate-300 dark:text-slate-600">|</span>
        <button onClick={clearAll} className="text-xs text-slate-500 hover:underline font-medium">Clear All</button>
        <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">{selectedFields.length} field{selectedFields.length !== 1 ? "s" : ""} selected</span>
      </div>

      {FIELD_GROUPS.map(group => {
        const allSelected = group.fields.every(f => selectedFields.includes(f));
        const someSelected = group.fields.some(f => selectedFields.includes(f));
        return (
          <div key={group.key} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <div
              className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800/60 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => toggleGroup(group)}
            >
              <Checkbox
                checked={allSelected}
                className={someSelected && !allSelected ? "opacity-50" : ""}
                onCheckedChange={() => toggleGroup(group)}
              />
              <span className={`font-semibold text-sm ${group.color}`}>{group.label}</span>
              <span className="ml-auto text-xs text-slate-400">
                {group.fields.filter(f => selectedFields.includes(f)).length}/{group.fields.length}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 p-4">
              {group.fields.map(field => (
                <div key={field} className="flex items-center gap-2">
                  <Checkbox
                    id={field}
                    checked={selectedFields.includes(field)}
                    onCheckedChange={() => toggle(field)}
                  />
                  <Label htmlFor={field} className="text-xs text-slate-600 dark:text-slate-300 cursor-pointer font-mono">
                    {field}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}