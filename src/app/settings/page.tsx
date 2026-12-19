import { ThemePicker } from "@/components/theme-picker";

export default function SettingsPage() {
  return (
    <div className="max-w-xl space-y-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="font-medium">Appearance</h2>
        <ThemePicker />
      </section>
    </div>
  );
}
