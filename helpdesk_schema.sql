/* ============================================================
   IT Help Desk & Ticketing Management System
   Database schema for Microsoft SQL Server (2016 SP1 or later)

   Open this file in SQL Server Management Studio (SSMS) and press F5.
   It creates the helpdesk_db database, its tables and the starter data.
   If the tables already exist it stops and changes nothing.
   Dates are stored in UTC.
   ============================================================ */

IF DB_ID(N'helpdesk_db') IS NULL
  CREATE DATABASE helpdesk_db;
GO

USE helpdesk_db;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.roles', N'U') IS NOT NULL
BEGIN
  RAISERROR(N'The help desk tables already exist in helpdesk_db. Nothing was changed.', 16, 1);
  SET NOEXEC ON; -- skip everything below
END
GO

-- ------------------------------------------------------------
-- LOOKUP TABLES
-- ------------------------------------------------------------
CREATE TABLE dbo.roles (
  id          INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_roles PRIMARY KEY,
  name        NVARCHAR(50)  NOT NULL CONSTRAINT uq_roles_name UNIQUE,
  description NVARCHAR(255) NULL,
  permissions NVARCHAR(MAX) NULL, -- JSON
  created_at  DATETIME2(3)  NOT NULL CONSTRAINT df_roles_created DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.categories (
  id         INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_categories PRIMARY KEY,
  name       NVARCHAR(100) NOT NULL CONSTRAINT uq_categories_name UNIQUE,
  icon       NVARCHAR(50)  NULL     CONSTRAINT df_categories_icon DEFAULT N'tag',
  is_active  BIT           NOT NULL CONSTRAINT df_categories_active DEFAULT 1,
  created_at DATETIME2(3)  NOT NULL CONSTRAINT df_categories_created DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.priorities (
  id        INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_priorities PRIMARY KEY,
  name      NVARCHAR(50) NOT NULL CONSTRAINT uq_priorities_name UNIQUE,
  color_hex NVARCHAR(7)  NOT NULL CONSTRAINT df_priorities_color DEFAULT N'#888888',
  sla_hours INT          NOT NULL CONSTRAINT df_priorities_sla DEFAULT 24
);

CREATE TABLE dbo.statuses (
  id         INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_statuses PRIMARY KEY,
  name       NVARCHAR(50) NOT NULL CONSTRAINT uq_statuses_name UNIQUE,
  color_hex  NVARCHAR(7)  NOT NULL CONSTRAINT df_statuses_color DEFAULT N'#888888',
  sort_order INT          NOT NULL CONSTRAINT df_statuses_sort DEFAULT 0
);
GO

-- ------------------------------------------------------------
-- USERS
-- ------------------------------------------------------------
CREATE TABLE dbo.users (
  id            NVARCHAR(36)  NOT NULL CONSTRAINT df_users_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                              CONSTRAINT pk_users PRIMARY KEY,
  full_name     NVARCHAR(100) NOT NULL,
  email         NVARCHAR(150) NOT NULL CONSTRAINT uq_users_email UNIQUE,
  password_hash NVARCHAR(255) NOT NULL,
  role_id       INT           NOT NULL CONSTRAINT df_users_role DEFAULT 3
                              CONSTRAINT fk_users_role REFERENCES dbo.roles(id),
  department    NVARCHAR(100) NULL,
  avatar_url    NVARCHAR(500) NULL,
  is_active     BIT           NOT NULL CONSTRAINT df_users_active DEFAULT 1,
  last_login    DATETIME2(3)  NULL,
  created_at    DATETIME2(3)  NOT NULL CONSTRAINT df_users_created DEFAULT SYSUTCDATETIME(),
  updated_at    DATETIME2(3)  NOT NULL CONSTRAINT df_users_updated DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.refresh_tokens (
  id         INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_refresh_tokens PRIMARY KEY,
  user_id    NVARCHAR(36)  NOT NULL CONSTRAINT fk_rt_user REFERENCES dbo.users(id) ON DELETE CASCADE,
  token      NVARCHAR(512) NOT NULL CONSTRAINT uq_refresh_tokens_token UNIQUE,
  expires_at DATETIME2(3)  NOT NULL,
  created_at DATETIME2(3)  NOT NULL CONSTRAINT df_rt_created DEFAULT SYSUTCDATETIME()
);
GO

-- ------------------------------------------------------------
-- TICKETS
-- ------------------------------------------------------------
-- Ticket numbers (TKT-00001, TKT-00002, ...) come from this sequence.
CREATE SEQUENCE dbo.ticket_ref_seq AS INT START WITH 1 INCREMENT BY 1 NO CACHE;
GO

CREATE TABLE dbo.tickets (
  id           NVARCHAR(36)  NOT NULL CONSTRAINT df_tickets_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                             CONSTRAINT pk_tickets PRIMARY KEY,
  reference_no NVARCHAR(20)  NOT NULL CONSTRAINT df_tickets_ref
                             DEFAULT (N'TKT-' + FORMAT(NEXT VALUE FOR dbo.ticket_ref_seq, N'D5'))
                             CONSTRAINT uq_tickets_ref UNIQUE,
  title        NVARCHAR(255) NOT NULL,
  description  NVARCHAR(MAX) NOT NULL,
  created_by   NVARCHAR(36)  NOT NULL CONSTRAINT fk_tickets_created_by  REFERENCES dbo.users(id),
  assigned_to  NVARCHAR(36)  NULL     CONSTRAINT fk_tickets_assigned_to REFERENCES dbo.users(id),
  category_id  INT           NOT NULL CONSTRAINT df_tickets_category DEFAULT 6
                             CONSTRAINT fk_tickets_category REFERENCES dbo.categories(id),
  priority_id  INT           NOT NULL CONSTRAINT df_tickets_priority DEFAULT 2
                             CONSTRAINT fk_tickets_priority REFERENCES dbo.priorities(id),
  status_id    INT           NOT NULL CONSTRAINT df_tickets_status DEFAULT 1
                             CONSTRAINT fk_tickets_status REFERENCES dbo.statuses(id),
  due_date     DATETIME2(3)  NULL,
  resolved_at  DATETIME2(3)  NULL,
  created_at   DATETIME2(3)  NOT NULL CONSTRAINT df_tickets_created DEFAULT SYSUTCDATETIME(),
  updated_at   DATETIME2(3)  NOT NULL CONSTRAINT df_tickets_updated DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_tickets_created_by  ON dbo.tickets(created_by);
CREATE INDEX ix_tickets_assigned_to ON dbo.tickets(assigned_to);

CREATE TABLE dbo.ticket_comments (
  id          NVARCHAR(36)  NOT NULL CONSTRAINT df_comments_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                            CONSTRAINT pk_ticket_comments PRIMARY KEY,
  ticket_id   NVARCHAR(36)  NOT NULL CONSTRAINT fk_comments_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  author_id   NVARCHAR(36)  NOT NULL CONSTRAINT fk_comments_author REFERENCES dbo.users(id),
  body        NVARCHAR(MAX) NOT NULL,
  is_internal BIT           NOT NULL CONSTRAINT df_comments_internal DEFAULT 0,
  created_at  DATETIME2(3)  NOT NULL CONSTRAINT df_comments_created DEFAULT SYSUTCDATETIME(),
  updated_at  DATETIME2(3)  NOT NULL CONSTRAINT df_comments_updated DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_comments_ticket ON dbo.ticket_comments(ticket_id);

CREATE TABLE dbo.ticket_attachments (
  id            NVARCHAR(36)  NOT NULL CONSTRAINT df_attach_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                              CONSTRAINT pk_ticket_attachments PRIMARY KEY,
  ticket_id     NVARCHAR(36)  NOT NULL CONSTRAINT fk_attach_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  uploaded_by   NVARCHAR(36)  NOT NULL CONSTRAINT fk_attach_user REFERENCES dbo.users(id),
  filename      NVARCHAR(500) NOT NULL, -- name on disk, in /uploads
  original_name NVARCHAR(255) NOT NULL,
  mime_type     NVARCHAR(100) NOT NULL,
  file_size     INT           NOT NULL CONSTRAINT df_attach_size DEFAULT 0,
  created_at    DATETIME2(3)  NOT NULL CONSTRAINT df_attach_created DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_attachments_ticket ON dbo.ticket_attachments(ticket_id);

CREATE TABLE dbo.ticket_assignments (
  id          NVARCHAR(36)  NOT NULL CONSTRAINT df_assign_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                            CONSTRAINT pk_ticket_assignments PRIMARY KEY,
  ticket_id   NVARCHAR(36)  NOT NULL CONSTRAINT fk_assign_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  assigned_to NVARCHAR(36)  NOT NULL CONSTRAINT fk_assign_to REFERENCES dbo.users(id),
  assigned_by NVARCHAR(36)  NOT NULL CONSTRAINT fk_assign_by REFERENCES dbo.users(id),
  assigned_at DATETIME2(3)  NOT NULL CONSTRAINT df_assign_at DEFAULT SYSUTCDATETIME(),
  note        NVARCHAR(MAX) NULL
);
CREATE INDEX ix_assignments_ticket ON dbo.ticket_assignments(ticket_id);

CREATE TABLE dbo.ticket_history (
  id         NVARCHAR(36)  NOT NULL CONSTRAINT df_history_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                           CONSTRAINT pk_ticket_history PRIMARY KEY,
  ticket_id  NVARCHAR(36)  NOT NULL CONSTRAINT fk_history_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  actor_id   NVARCHAR(36)  NOT NULL CONSTRAINT fk_history_actor REFERENCES dbo.users(id),
  action     NVARCHAR(100) NOT NULL,
  field_name NVARCHAR(100) NULL,
  old_value  NVARCHAR(MAX) NULL,
  new_value  NVARCHAR(MAX) NULL,
  note       NVARCHAR(MAX) NULL,
  created_at DATETIME2(3)  NOT NULL CONSTRAINT df_history_created DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_history_ticket ON dbo.ticket_history(ticket_id, created_at);

CREATE TABLE dbo.work_logs (
  id          NVARCHAR(36)  NOT NULL CONSTRAINT df_worklogs_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                            CONSTRAINT pk_work_logs PRIMARY KEY,
  ticket_id   NVARCHAR(36)  NOT NULL CONSTRAINT fk_worklogs_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  user_id     NVARCHAR(36)  NOT NULL CONSTRAINT fk_worklogs_user REFERENCES dbo.users(id),
  minutes     INT           NOT NULL CONSTRAINT ck_worklogs_minutes CHECK (minutes > 0),
  description NVARCHAR(MAX) NOT NULL,
  logged_at   DATETIME2(3)  NOT NULL CONSTRAINT df_worklogs_logged DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_worklogs_ticket ON dbo.work_logs(ticket_id);

CREATE TABLE dbo.ticket_ratings (
  id         NVARCHAR(36)   NOT NULL CONSTRAINT df_ratings_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                            CONSTRAINT pk_ticket_ratings PRIMARY KEY,
  ticket_id  NVARCHAR(36)   NOT NULL CONSTRAINT fk_ratings_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  user_id    NVARCHAR(36)   NOT NULL CONSTRAINT fk_ratings_user REFERENCES dbo.users(id),
  rating     TINYINT        NOT NULL CONSTRAINT ck_ratings_rating CHECK (rating BETWEEN 1 AND 5),
  comment    NVARCHAR(1000) NULL,
  created_at DATETIME2(3)   NOT NULL CONSTRAINT df_ratings_created DEFAULT SYSUTCDATETIME(),
  updated_at DATETIME2(3)   NOT NULL CONSTRAINT df_ratings_updated DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_ratings_ticket_user UNIQUE (ticket_id, user_id)
);

CREATE TABLE dbo.notifications (
  id         NVARCHAR(36)  NOT NULL CONSTRAINT df_notif_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                           CONSTRAINT pk_notifications PRIMARY KEY,
  user_id    NVARCHAR(36)  NOT NULL CONSTRAINT fk_notif_user REFERENCES dbo.users(id) ON DELETE CASCADE,
  ticket_id  NVARCHAR(36)  NULL     CONSTRAINT fk_notif_ticket REFERENCES dbo.tickets(id) ON DELETE CASCADE,
  type       NVARCHAR(50)  NOT NULL CONSTRAINT df_notif_type DEFAULT N'info',
  message    NVARCHAR(MAX) NOT NULL,
  is_read    BIT           NOT NULL CONSTRAINT df_notif_read DEFAULT 0,
  created_at DATETIME2(3)  NOT NULL CONSTRAINT df_notif_created DEFAULT SYSUTCDATETIME()
);
CREATE INDEX ix_notifications_user ON dbo.notifications(user_id, created_at DESC);

CREATE TABLE dbo.activity_logs (
  id         NVARCHAR(36)  NOT NULL CONSTRAINT df_log_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                           CONSTRAINT pk_activity_logs PRIMARY KEY,
  user_id    NVARCHAR(36)  NULL CONSTRAINT fk_log_user REFERENCES dbo.users(id) ON DELETE SET NULL,
  ticket_id  NVARCHAR(36)  NULL CONSTRAINT fk_log_ticket REFERENCES dbo.tickets(id) ON DELETE SET NULL,
  action     NVARCHAR(100) NOT NULL,
  old_value  NVARCHAR(MAX) NULL, -- JSON
  new_value  NVARCHAR(MAX) NULL, -- JSON
  ip_address NVARCHAR(45)  NULL,
  created_at DATETIME2(3)  NOT NULL CONSTRAINT df_log_created DEFAULT SYSUTCDATETIME()
);
GO

-- ------------------------------------------------------------
-- KNOWLEDGE BASE
-- ------------------------------------------------------------
CREATE TABLE dbo.kb_articles (
  id           NVARCHAR(36)  NOT NULL CONSTRAINT df_kb_id DEFAULT CONVERT(NVARCHAR(36), NEWID())
                             CONSTRAINT pk_kb_articles PRIMARY KEY,
  title        NVARCHAR(255) NOT NULL,
  body         NVARCHAR(MAX) NOT NULL,
  author_id    NVARCHAR(36)  NOT NULL CONSTRAINT fk_kb_author REFERENCES dbo.users(id),
  category_id  INT           NULL     CONSTRAINT fk_kb_category REFERENCES dbo.categories(id),
  is_published BIT           NOT NULL CONSTRAINT df_kb_published DEFAULT 0,
  is_approved  BIT           NOT NULL CONSTRAINT df_kb_approved DEFAULT 0,
  view_count   INT           NOT NULL CONSTRAINT df_kb_views DEFAULT 0,
  created_at   DATETIME2(3)  NOT NULL CONSTRAINT df_kb_created DEFAULT SYSUTCDATETIME(),
  updated_at   DATETIME2(3)  NOT NULL CONSTRAINT df_kb_updated DEFAULT SYSUTCDATETIME()
);
GO

-- ------------------------------------------------------------
-- TRIGGERS: keep updated_at current (MySQL's ON UPDATE CURRENT_TIMESTAMP)
-- ------------------------------------------------------------
CREATE TRIGGER dbo.trg_users_updated ON dbo.users AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL(@@PROCID) > 1 RETURN;
  UPDATE x SET updated_at = SYSUTCDATETIME() FROM dbo.users x JOIN inserted i ON i.id = x.id;
END
GO
CREATE TRIGGER dbo.trg_tickets_updated ON dbo.tickets AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL(@@PROCID) > 1 RETURN;
  UPDATE x SET updated_at = SYSUTCDATETIME() FROM dbo.tickets x JOIN inserted i ON i.id = x.id;
END
GO
CREATE TRIGGER dbo.trg_comments_updated ON dbo.ticket_comments AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL(@@PROCID) > 1 RETURN;
  UPDATE x SET updated_at = SYSUTCDATETIME() FROM dbo.ticket_comments x JOIN inserted i ON i.id = x.id;
END
GO
-- Reading an article only raises view_count, which is not an edit.
CREATE TRIGGER dbo.trg_kb_updated ON dbo.kb_articles AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF TRIGGER_NESTLEVEL(@@PROCID) > 1 OR UPDATE(view_count) RETURN;
  UPDATE x SET updated_at = SYSUTCDATETIME() FROM dbo.kb_articles x JOIN inserted i ON i.id = x.id;
END
GO

-- ------------------------------------------------------------
-- STARTER DATA
-- ------------------------------------------------------------
INSERT INTO dbo.roles (name, description, permissions) VALUES
  (N'Admin',            N'Full system access',                   N'["*"]'),
  (N'IT Support Agent', N'Manage and resolve tickets',           N'["tickets.*","comments.*","assignments.*"]'),
  (N'Employee',         N'Create and track own tickets',         N'["tickets.create","tickets.read_own"]'),
  (N'Manager',          N'Monitor team tickets and view reports', N'["tickets.read","reports.*"]');

INSERT INTO dbo.categories (name, icon) VALUES
  (N'Hardware', N'cpu'), (N'Software', N'code'), (N'Network', N'wifi'),
  (N'Email', N'mail'), (N'Access Request', N'key'), (N'Other', N'tag');

INSERT INTO dbo.priorities (name, color_hex, sla_hours) VALUES
  (N'Low', N'#6B7280', 72), (N'Medium', N'#2563EB', 24), (N'High', N'#D97706', 8), (N'Critical', N'#DC2626', 2);

INSERT INTO dbo.statuses (name, color_hex, sort_order) VALUES
  (N'Open', N'#2563EB', 1), (N'In Progress', N'#D97706', 2), (N'Pending', N'#6B7280', 3),
  (N'Resolved', N'#059669', 4), (N'Closed', N'#374151', 5);

-- Demo accounts. The password is the one the login page's demo buttons fill in.
-- Local use only: change or remove these accounts before the app goes online.
INSERT INTO dbo.users (full_name, email, password_hash, role_id, department) VALUES
  (N'System Admin',  N'admin@helpdesk.com',    N'$2a$10$2NWNB7HOFj2i.WvAUchq1eIKKRTIfKkGg2mYw8yxFQmQmx/CM2tHe', 1, N'IT'),
  (N'Support Agent', N'agent@helpdesk.com',    N'$2a$10$2NWNB7HOFj2i.WvAUchq1eIKKRTIfKkGg2mYw8yxFQmQmx/CM2tHe', 2, N'IT'),
  (N'John Employee', N'employee@helpdesk.com', N'$2a$10$2NWNB7HOFj2i.WvAUchq1eIKKRTIfKkGg2mYw8yxFQmQmx/CM2tHe', 3, N'Finance'),
  (N'Sarah Manager', N'manager@helpdesk.com',  N'$2a$10$2NWNB7HOFj2i.WvAUchq1eIKKRTIfKkGg2mYw8yxFQmQmx/CM2tHe', 4, N'Operations');
GO

PRINT N'helpdesk_db is ready.';
GO
SET NOEXEC OFF;
GO
