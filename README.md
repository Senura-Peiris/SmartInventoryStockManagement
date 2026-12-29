# Smart Inventory & Stock Management System

**An Intelligent, Role-Based Inventory Management Platform for Electronic Devices**

## Overview  = link : https://nimble-cactus-ad07cb.netlify.app/

Smart Inventory & Stock Management System is a modern, web-based application designed to simplify and improve inventory operations for businesses that manage electronic devices and related products. The platform provides a centralized environment for managing products, monitoring stock levels, organizing suppliers, tracking inventory movements, and maintaining visibility over business inventory activities.

The system is designed to support businesses such as electronic device retailers, mobile phone shops, computer stores, and technology distributors. It aims to reduce manual inventory management, improve stock accuracy, streamline daily operations, and support better business decisions through organized inventory information and intelligent data analysis.

Built using React and Supabase, the application follows a role-based access structure that separates administrative, management, and inventory staff responsibilities. This allows business owners and authorized employees to work within a shared system while accessing features appropriate to their assigned roles.

## Project Objectives

The main objectives of this project are to:

- Digitize and centralize electronic device inventory management.
- Improve the accuracy and visibility of stock information.
- Simplify product registration and inventory updates.
- Monitor low-stock and out-of-stock products.
- Organize supplier and purchasing information.
- Maintain records of stock movements and inventory activities.
- Provide role-based access for different employee responsibilities.
- Generate meaningful inventory reports and business insights.
- Explore AI-assisted inventory analysis and decision support.
<img src="https://github.com/Senura-Peiris/SmartInventoryStockManagement/blob/master/Screenshot_28-12-2026_183822_localhost.jpeg" alt="Index page of Inventory System" width="100%">

## Key Features

### 1. User Authentication and Role-Based Access

The system provides a secure authentication structure with different access levels for business users.

- Admin account registration and login.
- Secure login for Managers and Inventory Staff.
- Admin-controlled employee account creation.
- Role-based access control.
- Protected application routes.
- Business-specific user and inventory management.
- User profile management.

### 2. Dashboard and Business Overview

A centralized dashboard provides an overview of important inventory information.

- Total registered products.
- Available stock information.
- Low-stock product indicators.
- Out-of-stock product monitoring.
- Inventory valuation and relevant business statistics.
- Recent inventory activities.
- Role-specific dashboard information.

### 3. Product Management

A dedicated product management module allows authorized users to organize electronic device information.

- Add, view, edit, and manage product records.
- Maintain product names, categories, brands, and models.
- Record product codes and SKU information.
- Manage product descriptions and images.
- Store product pricing information.
- Maintain serial numbers or IMEI details where applicable.
- Record warranty-related information.
- Search, filter, sort, and organize product records.

### 4. Inventory and Stock Management

The inventory module helps businesses monitor and maintain accurate stock information.

- Monitor current stock quantities.
- Record stock additions and reductions.
- Track stock availability.
- Identify low-stock products.
- Identify out-of-stock products.
- Maintain inventory movement records.
- Monitor changes in stock quantities.
- Support more organized stock control.

### 5. Supplier Management

The supplier management module is designed to organize supplier-related information.

- Register and manage supplier records.
- Maintain supplier contact information.
- Organize supplier details.
- Associate suppliers with relevant products and purchasing activities.
- Access supplier information when managing inventory.

### 6. Purchase Management

The purchase management module is designed to support the purchasing process.

- Organize purchase records.
- Maintain supplier-related purchasing information.
- Track purchased products and quantities.
- Monitor purchase statuses.
- Maintain purchase history for inventory reference.

### 7. Reports and Analytics

The reporting module provides an organized way to understand inventory performance.

- Product and inventory summaries.
- Stock availability reports.
- Low-stock and out-of-stock reports.
- Inventory valuation summaries.
- Stock movement information.
- Purchasing-related summaries.
- Business performance insights.

### 8. AI-Powered Inventory Assistance

The project includes an AI-assisted inventory management concept intended to make inventory information easier to understand and support informed operational decisions.

Potential capabilities include:

- Natural-language inventory queries.
- Intelligent inventory summaries.
- Low-stock identification and insights.
- Stock trend analysis.
- Inventory-related recommendations.
- AI-assisted business information retrieval.

### 9. Notifications

The notification module is intended to help users stay informed about important inventory activities.

- Low-stock notifications.
- Out-of-stock alerts.
- Important inventory updates.
- Relevant system notifications.
- Business activity reminders.

### 10. Settings and User Management

Administrative features support business and employee account management.

- Manage employee accounts.
- Assign user roles.
- Maintain business information.
- Manage account-related settings.
- Configure system preferences.
- View and manage user profiles.

## User Roles

The application follows a role-based access model with three primary user categories.

| Role | Responsibilities |
|---|---|
| **Admin** | Manages the business, creates employee accounts, controls user access, and oversees the overall inventory system. |
| **Manager** | Oversees inventory operations, suppliers, purchasing activities, and relevant business reports. |
| **Inventory Staff** | Handles day-to-day product and stock-related activities according to assigned permissions. |

The Admin is responsible for creating Manager and Inventory Staff accounts. Employees access the application using their assigned login credentials rather than independently registering business accounts.

## Technology Stack

### Frontend

- **React.js** – Component-based user interface development.
- **Vite** – Development server and frontend build tool.
- **Tailwind CSS v4** – Responsive and modern user interface styling.
- **React Router** – Application routing and navigation.
- **Lucide React** – Interface icons.
- **Recharts** – Data visualization and dashboard charts.

### Backend and Database

- **Supabase** – Backend-as-a-Service platform.
- **Supabase Authentication** – User authentication and session management.
- **PostgreSQL** – Relational database management.
- **Supabase Row Level Security (RLS)** – Database-level access control.
- **Supabase Edge Functions** – Server-side operations and secure backend workflows.

I used supabase as the backend to store data.
<img src="https://github.com/Senura-Peiris/SmartInventoryStockManagement/blob/master/Screenshot%202026-12-28%20184118.png" alt="supabase image" width="100%">

### Additional Technologies

- **JavaScript (ES6+)** – Application logic.
- **HTML5** – Application structure.
- **CSS3** – Custom styling.
- **Cloudinary** – Product image storage and management.
- **Git and GitHub** – Version control and source code management.

## System Architecture

The application follows a modern frontend and backend architecture.

1. **Presentation Layer:** React provides the user interface and interactive application components.
2. **Application Layer:** Handles business logic, authentication flows, routing, validation, and role-based functionality.
3. **Backend Layer:** Supabase provides authentication, database access, and server-side functionality.
4. **Database Layer:** PostgreSQL stores business, user, product, supplier, purchasing, and inventory information.
5. **Security Layer:** Authentication, protected routes, role validation, and database-level access policies help protect business data.
6. **Media Storage Layer:** Cloudinary supports product image uploads and delivery.

## Installation and Setup

Follow the instructions below to run the project locally.

### Prerequisites

Make sure the following tools are installed:

- Node.js (LTS version recommended)
- npm
- Git
- Visual Studio Code or another code editor
- A Supabase project
- A Cloudinary account (if image uploads are enabled)

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/smart-inventory-management.git
```

### 2. Navigate to the Project Directory

```bash
cd smart-inventory-management
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory of the project.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key

VITE_CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_unsigned_upload_preset
```

Replace the placeholder values with the appropriate project credentials.

**Security Notice:** Never expose Supabase service-role keys, private API keys, or Cloudinary API secrets in frontend environment variables or commit them to the repository.

### 5. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in the terminal to access the application.

### 6. Build for Production

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Environment and Security

The application is designed around secure business data management.

- Authentication is handled through Supabase Auth.
- Protected routes restrict access to authenticated users.
- Role-based permissions determine which application features users can access.
- Row Level Security should be configured to protect business-specific records.
- Sensitive administrative operations should be performed through trusted server-side functions.
- Environment variables are used to configure external services.

Frontend route protection alone is not sufficient for data security. Database policies and server-side authorization must also enforce user permissions.

## Future Enhancements

The project can be extended with additional capabilities, including:

- Advanced AI-based stock demand forecasting.
- Automated purchase recommendations.
- Barcode and QR code scanning.
- Electronic device IMEI and serial number tracking.
- Warranty expiration reminders.
- Advanced inventory analytics.
- Exportable PDF and Excel reports.
- Sales and inventory integration.
- Multi-branch inventory management.
- Automated supplier notifications.
- Mobile-friendly inventory operations.
- Advanced audit logs and employee activity tracking.

## Project Status

**Development Status:** Active Development

The system is being developed as a modular inventory management solution. Features and integrations may evolve as development progresses. Some advanced AI, analytics, notification, and purchasing capabilities may require further implementation and testing before production use.

## Contribution

Contributions, suggestions, and improvements are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test the functionality.
5. Commit your changes with a meaningful message.
6. Submit a pull request.

## License

This project is currently maintained as a software development project. Licensing and redistribution terms can be specified in the repository's `LICENSE` file.

---

**Smart Inventory & Stock Management System**  
*Making Electronic Device Inventory Management Smarter, Simpler, and More Efficient.*
