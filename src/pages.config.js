import Dashboard from './pages/Dashboard';
import SubmitTicket from './pages/SubmitTicket';
import MyTickets from './pages/MyTickets';
import AllTickets from './pages/AllTickets';
import TicketDetails from './pages/TicketDetails';
import Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "SubmitTicket": SubmitTicket,
    "MyTickets": MyTickets,
    "AllTickets": AllTickets,
    "TicketDetails": TicketDetails,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: Layout,
};