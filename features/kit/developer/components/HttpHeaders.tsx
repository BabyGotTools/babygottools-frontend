"use client";

import ReferenceList from "./ReferenceList";
import { HTTP_HEADERS } from "../engines";

export default function HttpHeaders() {
  return <ReferenceList entries={HTTP_HEADERS} noun="header" showTitle={false} placeholder="Search: cors, cache, cookie…" />;
}
