import { api } from "@/lib/api-client";
import type { PagedResponse } from "@/lib/pagination";
import type { Client, ClientFormInput, ClientSummary, CreateClientInput } from "./schema";

/** Lists clients, alphabetical (paginated). */
export function listClients(page = 0, size = 20): Promise<PagedResponse<ClientSummary>> {
  return api.get("clients", { searchParams: { page, size } }).json<PagedResponse<ClientSummary>>();
}

/** Resolves a single client by id. */
export function getClient(id: string): Promise<Client> {
  return api.get(`clients/${id}`).json<Client>();
}

/** Registers a client (409 if the matricule is already taken). */
export function createClient(input: CreateClientInput): Promise<Client> {
  return api.post("clients", { json: input }).json<Client>();
}

/** Updates a client's descriptive details (matricule untouched — see updateClientMatricule). */
export function updateClient(id: string, input: ClientFormInput): Promise<Client> {
  return api.put(`clients/${id}`, { json: input }).json<Client>();
}

/** Corrects a data-entry mistake in the matricule (manager-only, 409 if already taken). */
export function updateClientMatricule(id: string, matricule: string): Promise<Client> {
  return api.put(`clients/${id}/matricule`, { json: { matricule } }).json<Client>();
}

/** The client's account numbers, oldest first. */
export function listClientAccounts(clientId: string): Promise<string[]> {
  return api.get(`clients/${clientId}/accounts`).json<string[]>();
}

/** Adds an account number to the client (ignored when already there); returns the updated list. */
export function addClientAccount(clientId: string, numero: string): Promise<string[]> {
  return api.post(`clients/${clientId}/accounts`, { json: { numero } }).json<string[]>();
}

/** Removes an account number from the client's list; returns the updated list. */
export function removeClientAccount(clientId: string, numero: string): Promise<string[]> {
  return api.delete(`clients/${clientId}/accounts/${encodeURIComponent(numero)}`).json<string[]>();
}
