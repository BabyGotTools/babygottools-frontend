"use client";

import ReferenceList from "./ReferenceList";
import { HTTP_STATUS } from "../engines";

export default function HttpStatus() {
  return <ReferenceList entries={HTTP_STATUS} noun="status code" placeholder="Search: 404, redirect, rate limit…" />;
}
