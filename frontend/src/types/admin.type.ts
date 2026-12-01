export type AuditLogPayloadValue =
  | string
  | number
  | boolean
  | null
  | AuditLogPayloadValue[]
  | { [key: string]: AuditLogPayloadValue };

export type AuditLogPayload = Record<string, AuditLogPayloadValue> | null;
