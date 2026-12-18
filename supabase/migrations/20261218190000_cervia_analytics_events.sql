-- Separate opt-in challenge traffic from standard play milestones.
-- Keeps all existing events valid; no change to roles, RLS or other tables.
ALTER TABLE public.me_game_events
  DROP CONSTRAINT me_game_events_event_type_check,
  ADD CONSTRAINT me_game_events_event_type_check CHECK (
    event_type IN (
      'page_view', 'play_start', 'mission_complete', 'heartbeat',
      'mission_selected', 'mission_started', 'navigation_reached',
      'docking_reached', 'mission_start_failed', 'registration_opened',
      'registration_submitted', 'account_verified',
      'cervia_view', 'cervia_start', 'cervia_complete_manual',
      'cervia_complete_assisted'
    )
  );
