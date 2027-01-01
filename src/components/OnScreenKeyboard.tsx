"use client";
import BackspaceIcon from "@mui/icons-material/Backspace";
import KeyboardCapslockIcon from "@mui/icons-material/KeyboardCapslock";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import { type FocusEvent, type ReactNode, useEffect, useState } from "react";

const LETTERS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const SYMBOLS = ["1234567890", "@#$%&-+()/", ":;_=?!'\"~"];

/** Replaces the selection (or `before` characters behind the cursor) the way typing would. */
function edit(field: HTMLInputElement, text: string, before = 0) {
  const end = field.selectionEnd ?? field.value.length;
  const start = field.selectionStart ?? end;
  field.setRangeText(text, start === end ? Math.max(0, start - before) : start, end, "end");
  // React listens for this event, so controlled fields update as if a real key was pressed.
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

const isTextField = (target: EventTarget): target is HTMLInputElement =>
  target instanceof HTMLInputElement && target.type === "text" && !target.readOnly && !target.ariaHidden;

/** Shows a keyboard under `children` while one of their text fields is in use: the frame has no other. */
export function WithKeyboard({ children }: { children: ReactNode }) {
  const [field, setField] = useState<HTMLInputElement | null>(null);

  // Once the keyboard has taken its space, bring the field back into view.
  useEffect(() => {
    field?.scrollIntoView({ block: "center" });
  }, [field]);

  return (
    <Stack
      sx={{ height: 1 }}
      onFocus={(event: FocusEvent) => isTextField(event.target) && setField(event.target)}
      // Hide after a tap elsewhere has finished, not on blur: moving the page mid-tap would miss its target.
      onClick={() => document.activeElement !== field && setField(null)}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>{children}</Box>
      {field && (
        <Keyboard
          onText={(text) => edit(field, text)}
          onBackspace={() => edit(field, "", 1)}
          onDone={() => {
            field.blur();
            setField(null);
          }}
        />
      )}
    </Stack>
  );
}

type KeyboardProps = { onText: (text: string) => void; onBackspace: () => void; onDone: () => void };

function Keyboard({ onText, onBackspace, onDone }: KeyboardProps) {
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);

  const [top, middle, bottom] = (symbols ? SYMBOLS : LETTERS).map((row) =>
    [...(shift ? row.toUpperCase() : row)].map((character) => (
      <Key
        key={character}
        onPress={() => {
          onText(character);
          setShift(false);
        }}
      >
        {character}
      </Key>
    )),
  );

  return (
    <Paper
      square
      elevation={8}
      role="group"
      aria-label="Keyboard"
      // Keep the cursor in the field while keys are tapped.
      onMouseDown={(event) => event.preventDefault()}
      sx={{ p: 1, touchAction: "manipulation", userSelect: "none" }}
    >
      <Stack spacing={0.75}>
        <Row>{top}</Row>
        <Row>{middle}</Row>
        <Row>
          {!symbols && (
            <Key label="Shift" wide selected={shift} onPress={() => setShift(!shift)}>
              <KeyboardCapslockIcon />
            </Key>
          )}
          {bottom}
          <Key label="Backspace" wide onPress={onBackspace}>
            <BackspaceIcon />
          </Key>
        </Row>
        <Row>
          <Key wide onPress={() => setSymbols(!symbols)}>
            {symbols ? "abc" : "123"}
          </Key>
          <Key onPress={() => onText(",")}>,</Key>
          <Key label="Space" grow={5} onPress={() => onText(" ")}>
            space
          </Key>
          <Key onPress={() => onText(".")}>.</Key>
          <Key onPress={() => onText("/")}>/</Key>
          <Key wide selected onPress={onDone}>
            Done
          </Key>
        </Row>
      </Stack>
    </Paper>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <Stack direction="row" spacing={0.75} sx={{ justifyContent: "center" }}>
    {children}
  </Stack>
);

type KeyProps = {
  children: ReactNode;
  /** Spoken name, when the key shows an icon. */
  label?: string;
  wide?: boolean;
  grow?: number;
  selected?: boolean;
  onPress: () => void;
};

function Key({ children, label, wide = false, grow = wide ? 1.5 : 1, selected = false, onPress }: KeyProps) {
  return (
    <Button
      aria-label={label}
      tabIndex={-1}
      variant="contained"
      color={selected ? "primary" : "inherit"}
      disableElevation
      onClick={onPress}
      sx={{
        flex: `${grow} 1 0`,
        maxWidth: grow * 96,
        minWidth: 0,
        height: 48,
        px: 0,
        borderRadius: 1 / 2,
        fontSize: "h4.fontSize",
        textTransform: "none",
        ...(!selected && { bgcolor: "action.selected", color: "text.primary" }),
      }}
    >
      {children}
    </Button>
  );
}
