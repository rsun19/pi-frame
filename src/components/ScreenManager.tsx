"use client";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { type FormEvent, useState } from "react";
import { errorMessage, manageRequest } from "@/lib/client/api";
import { LIVE_ENDPOINTS } from "@/lib/live";
import type { ScreenSettings } from "@/lib/screen";

const WAKE_CHOICES = [1, 5, 10, 30, 60];

type Props = { initial: ScreenSettings; accessKey: string };

export function ScreenManager({ initial, accessKey }: Props) {
  const [screen, setScreen] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const change = (changes: Partial<ScreenSettings>) => setScreen((current) => ({ ...current, ...changes }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      setScreen(
        await manageRequest<ScreenSettings>(LIVE_ENDPOINTS.screen, accessKey, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(screen),
        }),
      );
      setSaved(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack component="form" spacing={3} onSubmit={save}>
      <Stack spacing={0.5}>
        <Typography variant="h4" component="h2">
          Screen
        </Typography>
        <FormControlLabel
          control={<Switch checked={screen.scheduled} onChange={(_, scheduled) => change({ scheduled })} />}
          label="Turn off at night"
        />
        <Typography variant="body2" color="text.secondary">
          {screen.scheduled ? "Tap the dark screen to wake it for a while." : "The screen stays on day and night."}
        </Typography>
      </Stack>

      {screen.scheduled && (
        <>
          <Stack direction="row" spacing={2}>
            <TimeField label="Turns on at" value={screen.onFrom} onChange={(onFrom) => change({ onFrom })} />
            <TimeField label="Turns off at" value={screen.onUntil} onChange={(onUntil) => change({ onUntil })} />
          </Stack>
          <TextField
            select
            label="After a tap at night, stay on for"
            value={screen.wakeMinutes}
            onChange={(event) => change({ wakeMinutes: Number(event.target.value) })}
          >
            {WAKE_CHOICES.map((minutes) => (
              <MenuItem key={minutes} value={minutes}>
                {minutes} minute{minutes === 1 ? "" : "s"}
              </MenuItem>
            ))}
          </TextField>
        </>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      <Button type="submit" variant="contained" size="large" loading={saving}>
        Save
      </Button>

      <Snackbar
        open={saved}
        autoHideDuration={4000}
        onClose={() => setSaved(false)}
        message="Saved. The frame updates within a minute."
      />
    </Stack>
  );
}

type TimeFieldProps = { label: string; value: string; onChange: (value: string) => void };

function TimeField({ label, value, onChange }: TimeFieldProps) {
  return (
    <TextField
      type="time"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required
      fullWidth
      slotProps={{ inputLabel: { shrink: true } }}
    />
  );
}
