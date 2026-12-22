import loadoutData from "./loadoutData.js";

export const throwables = Object.values(
  loadoutData.throwable ?? {}
).map(item => item.name);

export const deployables = Object.values(
  loadoutData.deployable ?? {}
).map(item => item.name);

export const tools = Object.values(
  loadoutData.tool ?? {}
).map(item => item.name);