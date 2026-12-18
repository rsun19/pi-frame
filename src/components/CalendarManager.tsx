"use client";
import DeleteIcon from "@mui/icons-material/Delete";
import EventIcon from "@mui/icons-material/Event";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { type FormEvent, useState } from "react";
import { errorMessage, manageRequest } from "@/lib/client/api";
import { calendarColors } from "@/lib/client/calendar-colors";
import type { CalendarSource } from "@/lib/types";

const ENDPOINT = "/api/calendars";

type Props = { initial: CalendarSource[]; accessKey: string };

export function CalendarManager({ initial, accessKey }: Props) {
  const theme = useTheme();
  const colors = calendarColors(theme);
  const [calendars, setCalendars] = useState(initial);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CalendarSource | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      setCalendars(
        await manageRequest<CalendarSource[]>(ENDPOINT, accessKey, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, url }),
        }),
      );
      setMessage(`Added ${name}`);
      setName("");
      setUrl("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      setCalendars(await manageRequest<CalendarSource[]>(`${ENDPOINT}/${pendingDelete.id}`, accessKey, { method: "DELETE" }));
      setMessage(`Removed ${pendingDelete.name}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPendingDelete(null);
    }
  }

  return (
    <Stack spacing={3}>
      {calendars.length > 0 ? (
        <Paper variant="outlined">
          <List disablePadding>
            {calendars.map((calendar, index) => (
              <ListItem
                key={calendar.id}
                secondaryAction={
                  <IconButton edge="end" aria-label={`Remove ${calendar.name}`} onClick={() => setPendingDelete(calendar)}>
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemIcon>
                  <EventIcon sx={{ color: colors[index % colors.length] }} />
                </ListItemIcon>
                <ListItemText primary={calendar.name} secondary={calendar.host} />
              </ListItem>
            ))}
          </List>
        </Paper>
      ) : (
        <Typography color="text.secondary">No calendars yet.</Typography>
      )}

      <Stack component="form" spacing={2} onSubmit={add}>
        <Typography variant="h4" component="h2">
          Add a calendar
        </Typography>
        <TextField label="Name" placeholder="e.g. Our plans" value={name} onChange={(e) => setName(e.target.value)} required />
        <TextField
          label="Secret address in iCal format"
          placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          slotProps={{ htmlInput: { inputMode: "url", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } }}
        />
        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Button type="submit" variant="contained" size="large" loading={saving}>
          Add calendar
        </Button>
        <Alert severity="info" variant="outlined">
          In Google Calendar on a computer (or a phone browser in desktop mode): Settings → pick the calendar under
          “Settings for my calendars” → Integrate calendar → copy “Secret address in iCal format”.
        </Alert>
      </Stack>

      <Dialog open={pendingDelete !== null} onClose={() => setPendingDelete(null)}>
        <DialogTitle>Remove {pendingDelete?.name}?</DialogTitle>
        <DialogContent>Its events will disappear from the frame. You can add it again any time.</DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)}>Keep</Button>
          <Button color="error" onClick={confirmDelete}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={message !== null} autoHideDuration={3000} onClose={() => setMessage(null)} message={message} />
    </Stack>
  );
}
