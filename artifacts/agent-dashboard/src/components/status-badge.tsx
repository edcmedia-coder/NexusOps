import { Badge } from "@/components/ui/badge";

type StatusType = "idle" | "running" | "completed" | "failed" | "stopped" | "queued";

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const config: Record<StatusType, { label: string; classes: string }> = {
    idle: { label: "Idle", classes: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
    running: { label: "Running", classes: "bg-blue-500/10 text-blue-500 border-blue-500/20 animate-pulse" },
    completed: { label: "Completed", classes: "bg-green-500/10 text-green-500 border-green-500/20" },
    failed: { label: "Failed", classes: "bg-red-500/10 text-red-500 border-red-500/20" },
    stopped: { label: "Stopped", classes: "bg-orange-500/10 text-orange-500 border-orange-500/20" },
    queued: { label: "Queued", classes: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20" },
  };

  const { label, classes } = config[status] || config.idle;

  return (
    <Badge variant="outline" className={`font-mono text-xs uppercase tracking-wider ${classes} ${className}`}>
      {label}
    </Badge>
  );
}
