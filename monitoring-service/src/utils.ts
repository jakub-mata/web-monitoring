import { ObjectId } from "mongodb";
import { PingParams } from "./schemas";
import { WebsiteParams } from "./schemas";

export function PingToGeneral(
  id: ObjectId,
  params: PingParams,
): MonitorJobData {
  return {
    monitorId: id,
    host: params.host,
    port: params.port,
  };
}

export function WebMonToGeneral(
  id: ObjectId,
  params: WebsiteParams,
): MonitorJobData {
  return {
    monitorId: id,
    url: params.url,
    checkStatus: params.checkStatus,
    keywords: params.keywords,
  };
}

export interface MonitorJobData {
  monitorId: ObjectId;
  host?: string;
  port?: number;
  url?: string;
  checkStatus?: boolean;
  keywords?: string[];
}
