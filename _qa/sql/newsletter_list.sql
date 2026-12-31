-- The only people who may get the weekly email: they pressed Yes, and their address is verified.
select u.email, n.chosen_at from public.newsletter_choices n join auth.users u on u.id = n.user_id
where n.choice and u.email_confirmed_at is not null order by n.chosen_at;
