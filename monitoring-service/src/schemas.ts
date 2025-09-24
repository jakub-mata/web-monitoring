import { ObjectId } from "mongodb";

export interface MonitorSchema {
  _id: ObjectId;
  projectId: ObjectId;
  label: string;
  periodicity: number;
  type: string;
  badgeLabel: string;
  params: PingParams | WebsiteParams;
  createdAt?: Date;
  updatedAt?: Date;
}

export type StatusSchema = {
  monitor_id: ObjectId;
  date: Date;
  ok: boolean;
  response_time: number;
};

export type PingParams = {
  host: string;
  port: number;
};

export type WebsiteParams = {
  url: string;
  checkStatus?: boolean;
  keywords?: string[];
};
