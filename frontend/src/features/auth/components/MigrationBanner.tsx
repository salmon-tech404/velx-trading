import React from "react";
import { CloudCheck, X } from "lucide-react";
import { Trans } from "react-i18next";
import { useAuthStore } from "../stores/authStore";

export function MigrationBanner() {
  const { user, migratedCount } = useAuthStore();
  const [dismissed, setDismissed] = React.useState(false);

  if (!user || !migratedCount || dismissed) return null;

  return (
    <div className="bg-brand-yellow/10 border-b border-brand-yellow/30 px-4 py-2 text-xs flex items-center justify-between text-foreground">
      <div className="flex items-center gap-2">
        <CloudCheck className="w-4 h-4 text-brand-yellow shrink-0" />
        <span>
          <Trans
            i18nKey="auth.migration.banner"
            values={{ count: migratedCount }}
            components={{
              1: <strong className="text-brand-yellow" />,
            }}
          />
        </span>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-muted-foreground hover:text-foreground cursor-pointer p-1"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
