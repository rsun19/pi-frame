"use client";
import BedtimeIcon from "@mui/icons-material/Bedtime";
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
import { formatTimeOfDay } from "@/lib/dates";
import { LIVE_ENDPOINTS, refreshLive } from "@/lib/live";
import type { FrameSettings } from "@/lib/settings";

const SLIDE_CHOICES = [10, 20, 30, 60, 2 * 60, 5 * 60, 15 * 60, 60 * 60];
const WAKE_CHOICES = [1, 5, 10, 30, 60];
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, index) => `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`,
);

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

function formatSeconds(seconds: number): string {
  if (seconds % 3600 === 0) return plural(seconds / 3600, "hour");
  if (seconds % 60 === 0) return plural(seconds / 60, "minute");
  return plural(seconds, "second");
}

type Props = { initial: FrameSettings; accessKey: string; locale: string };

/** Everything here is a tap away (no typing), so it works the same on a phone and on the frame. */
export function SettingsManager({ initial, accessKey, locale }: Props) {
  const [{ screen, slideshow }, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const changeScreen = (changes: Partial<FrameSettings["screen"]>) =>
    setSettings((current) => ({ ...current, screen: { ...current.screen, ...changes } }));
  const formatTime = (time: string) => formatTimeOfDay(time, locale);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      setSettings(
        await manageRequest<FrameSettings>(LIVE_ENDPOINTS.settings, accessKey, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ screen, slideshow }),
        }),
      );
      setMessage("Saved. The frame updates in a few seconds.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function sleepNow() {
    setError(null);
    try {
      await manageRequest("/api/screen/sleep", accessKey, { method: "POST" });
      setMessage("The screen turns off in a few seconds.");
      // On the frame itself, go dark right away.
      refreshLive();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <Stack component="form" spacing={3} onSubmit={save}>
      <Typography variant="h4" component="h2">
        Photos
      </Typography>
      <Choice
        label="Show each photo for"
        value={slideshow.seconds}
        choices={SLIDE_CHOICES}
        format={formatSeconds}
        onChange={(seconds) => setSettings((current) => ({ ...current, slideshow: { seconds } }))}
      />

      <Stack spacing={1}>
        <Typography variant="h4" component="h2">
          Screen
        </Typography>
        <Button variant="outlined" size="large" startIcon={<BedtimeIcon />} onClick={sleepNow}>
          Turn off now
        </Button>
        <Typography variant="body2" color="text.secondary">
          For when you go out. It stays off until someone taps the frame.
        </Typography>
        <FormControlLabel
          control={<Switch checked={screen.scheduled} onChange={(_, scheduled) => changeScreen({ scheduled })} />}
          label="Turn off at night"
        />
        <Typography variant="body2" color="text.secondary">
          {screen.scheduled ? "Tap the dark screen to wake it for a while." : "The screen stays on day and night."}
        </Typography>
      </Stack>
      {screen.scheduled && (
        <>
          <Stack direction="row" spacing={2}>
            <Choice
              label="Turns on at"
              value={screen.onFrom}
              choices={HALF_HOURS}
              format={formatTime}
              onChange={(onFrom) => changeScreen({ onFrom })}
            />
            <Choice
              label="Turns off at"
              value={screen.onUntil}
              choices={HALF_HOURS}
              format={formatTime}
              onChange={(onUntil) => changeScreen({ onUntil })}
            />
          </Stack>
          <Choice
            label="After a tap at night, stay on for"
            value={screen.wakeMinutes}
            choices={WAKE_CHOICES}
            format={(minutes) => formatSeconds(minutes * 60)}
            onChange={(wakeMinutes) => changeScreen({ wakeMinutes })}
          />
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

      <Snackbar open={message !== null} autoHideDuration={4000} onClose={() => setMessage(null)} message={message} />
    </Stack>
  );
}

type ChoiceProps<T> = {
  label: string;
  value: T;
  choices: T[];
  format: (value: T) => string;
  onChange: (value: T) => void;
};

function Choice<T extends string | number>({ label, value, choices, format, onChange }: ChoiceProps<T>) {
  // Keep a saved value selectable even when it isn't one of the usual choices.
  const options = choices.includes(value) ? choices : [value, ...choices];
  return (
    <TextField
      select
      fullWidth
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } } } }}
    >
      {options.map((option) => (
        <MenuItem key={option} value={option}>
          {format(option)}
        </MenuItem>
      ))}
    </TextField>
  );
}
