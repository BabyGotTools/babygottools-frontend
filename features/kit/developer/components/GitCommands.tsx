"use client";

import ReferenceList from "./ReferenceList";
import { GIT_COMMANDS } from "../engines";

export default function GitCommands() {
  return <ReferenceList entries={GIT_COMMANDS} noun="command" placeholder="Search: undo, stash, branch…" />;
}
