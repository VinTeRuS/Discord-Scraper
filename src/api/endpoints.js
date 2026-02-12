const API_VERSION = 'v9';
const BASE_URL = `https://discord.com/api/${API_VERSION}`;

const endpoints = {
    me: () => `${BASE_URL}/users/@me`,
    myGuilds: () => `${BASE_URL}/users/@me/guilds`,
    myChannels: () => `${BASE_URL}/users/@me/channels`,
    user: (id) => `${BASE_URL}/users/${id}`,

    guild: (id) => `${BASE_URL}/guilds/${id}`,
    guildChannels: (id) => `${BASE_URL}/guilds/${id}/channels`,
    guildMembers: (id) => `${BASE_URL}/guilds/${id}/members`,

    channel: (id) => `${BASE_URL}/channels/${id}`,

    inviteInfo: (code) => `${BASE_URL}/invites/${code}?with_counts=true`,
    acceptInvite: (code) => `${BASE_URL}/invites/${code}`,

    messages: (channelId, params = {}) => {
        const url = new URL(`${BASE_URL}/channels/${channelId}/messages`);
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null) {
                url.searchParams.set(key, value);
            }
        }
        return url.toString();
    },

    searchGuild: (guildId, params = {}) => {
        const url = new URL(`${BASE_URL}/guilds/${guildId}/messages/search`);
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null) {
                url.searchParams.set(key, value);
            }
        }
        return url.toString();
    },

    avatar: (userId, hash, size = 128) =>
        `https://cdn.discordapp.com/avatars/${userId}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=${size}`,

    guildIcon: (guildId, hash, size = 128) =>
        `https://cdn.discordapp.com/icons/${guildId}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=${size}`,

    defaultAvatar: (discriminator) =>
        `https://cdn.discordapp.com/embed/avatars/${parseInt(discriminator) % 5}.png`,
};

export { BASE_URL, API_VERSION };
export default endpoints;
