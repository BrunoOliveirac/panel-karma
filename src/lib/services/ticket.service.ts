import { api } from "../client/axios";
import {
  TicketCounts,
  TicketListParams,
  TicketListResponse,
} from "../models/ticket";

interface AddTicketRequest {
  title: string;
  description: string;
}

/** Service layer for the shared ticket home. */
export class TicketService {
  /**
   * Create a new ticket for the authenticated user.
   * @param ticket - The ticket with title and description to create.
   * @returns Status.
   */
  public createTicket = async (ticket: AddTicketRequest): Promise<string> => {
    const response = await api.post<string>("/tickets/create", ticket);
    return response.data;
  };

  /**
   * Support accepts an open ticket.
   * @param ticketId Ticket's ID.
   * @returns Status.
   */
  public acceptTicket = async (ticketId: string): Promise<string> => {
    const response = await api.post<string>("/tickets/accept", {
      ticketId,
    });

    return response.data;
  };

  /**
   * Resolve a ticket. The list and the chat call this same method.
   * @param ticketId Ticket's ID.
   * @returns Status.
   */
  public resolveTicket = async (ticketId: string): Promise<string> => {
    const response = await api.post<string>(`/tickets/resolve/${ticketId}`);
    return response.data;
  };

  /**
   * Cancel a ticket. The list and the chat call this same method.
   * @param ticketId Ticket's ID.
   * @returns Status.
   */
  public cancelTicket = async (ticketId: string): Promise<string> => {
    const response = await api.post<string>(`/tickets/cancel/${ticketId}`);
    return response.data;
  };

  /**
   * Card totals for the authenticated user.
   */
  public countTickets = async (): Promise<TicketCounts> => {
    return (await api.get<TicketCounts>("/tickets/counts")).data;
  };

  /**
   * One page of tickets for the authenticated user.
   * Called again when the page or the filters change.
   */
  public listTickets = async ({
    page,
    pageSize,
    query,
    status,
    startDate,
    endDate,
    timeZone,
  }: TicketListParams): Promise<TicketListResponse> => {
    const params: Record<string, string | number | undefined> = {
      page,
      pageSize,
    };

    if (query?.trim()) params.query = query.trim();
    if (status) params.status = status;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if ((startDate || endDate) && timeZone) params.timeZone = timeZone;

    return (await api.get<TicketListResponse>("/tickets/list", { params }))
      .data;
  };
}
