"use client";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import DeleteIcon from "@mui/icons-material/Delete";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import ImageList from "@mui/material/ImageList";
import ImageListItem from "@mui/material/ImageListItem";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ChangeEvent, useState } from "react";
import { errorMessage, manageRequest } from "@/lib/client/api";
import { preparePhoto } from "@/lib/client/prepare-photo";
import { useLive } from "@/lib/client/useLive";
import { LIVE_ENDPOINTS, type Live } from "@/lib/live";
import { type DeleteResult, photoUrl } from "@/lib/photos";

type Props = { initial: Live<string[]>; accessKey: string };
type Progress = { done: number; total: number };

export function PhotoManager({ initial, accessKey }: Props) {
  const [live, refresh] = useLive("photos", initial);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const photos = live.data ?? [];
  // Photos removed elsewhere (another phone) drop out of the selection on their own.
  const chosen = photos.filter((id) => selected.has(id));
  const allChosen = photos.length > 0 && chosen.length === photos.length;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (!files.length) return;

    const failures: string[] = [];
    setFailed([]);
    setProgress({ done: 0, total: files.length });
    // One at a time keeps the phone's memory use low and the Pi's load gentle.
    for (const [index, file] of files.entries()) {
      try {
        const { deleted, skipped } = await manageRequest<DeleteResult>(LIVE_ENDPOINTS.photos, accessKey, { method: "POST", body: await preparePhoto(file) });
      } catch (error) {
        failures.push(`${file.name}: ${errorMessage(error)}`);
      }
      setProgress({ done: index + 1, total: files.length });
    }

    setProgress(null);
    setFailed(failures);
    const added = files.length - failures.length;
    if (added) setMessage(`Added ${countPhotos(added)} to the frame`);
    await refresh();
  }

  async function deleteChosen() {
    setDeleting(true);
    try {
      const { deleted, skipped } = await manageRequest<DeleteResult>(LIVE_ENDPOINTS.photos, accessKey, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: chosen }),
      });
      setMessage(
        skipped ? `Deleted ${countPhotos(deleted)} · ${skipped} couldn't be deleted` : `Deleted ${countPhotos(deleted)}`,
      );
      setSelected(new Set());
    } catch (error) {
      setFailed([errorMessage(error)]);
    } finally {
      setDeleting(false);
      setConfirming(false);
      await refresh();
    }
  }

  return (
    <Stack spacing={3}>
      <Button
        component="label"
        variant="contained"
        size="large"
        startIcon={<AddPhotoAlternateIcon />}
        disabled={progress !== null}
        sx={{ py: 2 }}
      >
        {progress ? `Adding ${progress.done + 1} of ${progress.total}…` : "Choose photos"}
        <input hidden type="file" accept="image/*" multiple onChange={upload} />
      </Button>

      {progress && <LinearProgress variant="determinate" value={(progress.done / progress.total) * 100} />}

      {failed.length > 0 && (
        <Alert severity="error" onClose={() => setFailed([])}>
          {failed.map((failure) => (
            <div key={failure}>{failure}</div>
          ))}
        </Alert>
      )}

      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="overline" color="text.secondary">
          On the frame · {photos.length}
        </Typography>
        {photos.length > 0 && (
          <Button size="small" onClick={() => setSelected(allChosen ? new Set() : new Set(photos))}>
            {allChosen ? "Clear selection" : "Select all"}
          </Button>
        )}
      </Stack>

      <ImageList cols={3} gap={8} sx={{ m: 0 }}>
        {photos.map((id) => {
          const isChosen = selected.has(id);
          return (
            <ImageListItem
              key={id}
              component="button"
              type="button"
              aria-pressed={isChosen}
              aria-label={isChosen ? "Selected photo" : "Photo"}
              onClick={() => toggle(id)}
              sx={{
                p: 0,
                border: 0,
                cursor: "pointer",
                aspectRatio: "1",
                overflow: "hidden",
                borderRadius: 1,
                outline: isChosen ? 3 : 0,
                outlineColor: "primary.main",
                outlineOffset: -3,
              }}
            >
              <img src={photoUrl(id, "thumb")} alt="" loading="lazy" style={{ opacity: isChosen ? 0.6 : 1 }} />
              <Checkbox
                checked={isChosen}
                tabIndex={-1}
                size="small"
                // The whole photo is the button; the checkbox only shows its state.
                sx={{ position: "absolute", top: 4, left: 4, p: 0.25, bgcolor: "background.paper", pointerEvents: "none" }}
                slotProps={{ input: { "aria-hidden": true } }}
              />
            </ImageListItem>
          );
        })}
      </ImageList>

      {chosen.length > 0 && (
        <Paper
          elevation={8}
          sx={{ position: "sticky", bottom: 16, p: 1.5, display: "flex", alignItems: "center", gap: 1 }}
        >
          <Typography sx={{ flex: 1, pl: 1 }}>{chosen.length} selected</Typography>
          <Button onClick={() => setSelected(new Set())}>Cancel</Button>
          <Button variant="contained" color="error" startIcon={<DeleteIcon />} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </Paper>
      )}

      <Dialog open={confirming} onClose={() => !deleting && setConfirming(false)}>
        <DialogTitle>Delete {countPhotos(chosen.length)}?</DialogTitle>
        <DialogContent>{chosen.length === 1 ? "It" : "They"} will be removed from the frame. This can't be undone.</DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)} disabled={deleting}>
            Keep
          </Button>
          <Button color="error" onClick={deleteChosen} loading={deleting}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={message !== null} autoHideDuration={3000} onClose={() => setMessage(null)} message={message} />
    </Stack>
  );
}

const countPhotos = (count: number) => `${count} photo${count === 1 ? "" : "s"}`;
