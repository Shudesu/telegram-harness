"use client";

import { useActionState, useState } from "react";
import { checkBotTokenInput } from "@telegram-harness/shared/token-check";
import type { ConnectState } from "../lib/setup-model";
import { ConnectBotView } from "./ConnectBotView";

type ServerAction = (previous: ConnectState, formData: FormData) => Promise<ConnectState>;

/** The real form: live format check while typing, then a server action that asks Telegram. */
export function ConnectBotForm({ connect, register }: { connect: ServerAction; register: ServerAction }) {
  const [value, setValue] = useState("");
  const [reveal, setReveal] = useState(false);
  const [state, connectAction, connecting] = useActionState(connect, { kind: "idle" } as ConnectState);
  const [registered, registerAction, registering] = useActionState(register, { kind: "idle" } as ConnectState);
  // The newest answer wins: after "登録する" its result replaces the first one.
  const server = registered.kind !== "idle" ? registered : state;
  return (
    <ConnectBotView
      value={value}
      check={checkBotTokenInput(value)}
      server={server}
      pending={connecting || registering}
      reveal={reveal}
      onReveal={setReveal}
      inputProps={{ value, onChange: (event) => setValue(event.target.value) }}
      action={connectAction}
      secretAction={registerAction}
    />
  );
}
