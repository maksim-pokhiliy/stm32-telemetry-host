import process from "node:process";

import { startupLine } from "./startup-line.ts";

process.stdout.write(`${startupLine(process.versions.node)}\n`);
