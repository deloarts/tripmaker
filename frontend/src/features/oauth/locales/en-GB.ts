export default {
  oauth: {
    title: 'Connect an app',
    loading: 'Checking the request...',
    asks: '{name} wants to connect to @:{\'app.name\'}',
    returnsTo: 'Returns to {host}',
    intro: 'If you allow it, the app can work in @:{\'app.name\'} for you, with your permissions or fewer.',
    mayLabel: 'The app may',
    scopes: {
      use_mcp: 'Read your trips',
      write_trips: 'Change your trips',
    },
    scopeHints: {
      use_mcp: 'Search and read the trips you can see, with their places and plans.',
      write_trips: 'Create trips and edit the ones you may edit.',
    },
    safety: 'You can disconnect the app at any time under Account, AI agents.',
    allow: 'Allow',
    deny: 'Decline',
    consentTitle: 'Consent for AI agents',
    consentText: 'Connecting an app needs your consent that AI agents may act for you. You can withdraw it at any time on your account page, which also disconnects every app.',
    consentAndContinue: 'Agree and continue',
    backHome: 'Back to the start page',
    errors: {
      generic: 'This request could not be checked.',
      incomplete: 'This link is incomplete. Start the connection again from the app.',
      OAuthDisabledError: 'Connecting apps is switched off here.',
      AgentAccessDisabledError: 'AI agents are switched off here.',
      PermissionDeniedError: 'Your account may not connect AI agents. Ask an administrator for the permission.',
      SystemUserProtectedError: 'The administrator account cannot connect apps. Sign in with your personal account.',
    },
  },
}
