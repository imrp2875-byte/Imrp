require('dotenv').config();
const { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Konfigurasi Nama Role & Prefix
const PREFIX = '!';
const JAIL_ROLE_NAME = 'Jailed'; // Pastikan role ini sudah dibuat di server Discord

// Menyimpan role lama user sementara di memori
const savedRoles = new Map();

client.once('ready', () => {
    console.log(`✅ Bot online sebagai ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // Cek izin administrator/moderator
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return;
    }

    // --- PERINTAH JAIL ---
    if (command === 'jail') {
        const target = message.mentions.members.first();
        if (!target) return message.reply('❌ Tag member yang ingin dimasukkan ke penjara! Contoh: `!jail @user Melanggar aturan`');

        const reason = args.slice(1).join(' ') || 'Tidak ada alasan';
        const jailRole = message.guild.roles.cache.find(r => r.name === JAIL_ROLE_NAME);

        if (!jailRole) {
            return message.reply(`❌ Role **${JAIL_ROLE_NAME}** tidak ditemukan! Buat role tersebut terlebih dahulu dan atur izin channel-nya.`);
        }

        if (target.roles.cache.has(jailRole.id)) {
            return message.reply('⚠️ Member tersebut sudah berada di dalam penjara.');
        }

        try {
            // Simpan role lama (kecuali @everyone dan role yang dikelola bot/integrasi)
            const currentRoles = target.roles.cache.filter(r => r.id !== message.guild.id && !r.managed);
            savedRoles.set(target.id, currentRoles.map(r => r.id));

            // Ganti semua role dengan role Jailed
            await target.roles.set([jailRole.id]);

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🚓 PENJARA / JAIL')
                .addFields(
                    { name: 'Tersangka', value: `${target.user.tag}`, inline: true },
                    { name: 'Petugas', value: `${message.author.tag}`, inline: true },
                    { name: 'Alasan', value: reason }
                )
                .setTimestamp();

            message.channel.send({ embeds: [embed] });
        } catch (err) {
            console.error(err);
            message.reply('❌ Gagal memproses jail. Pastikan posisi **Role Bot** lebih tinggi dari role target dan role Jailed!');
        }
    }

    // --- PERINTAH UNJAIL ---
    if (command === 'unjail') {
        const target = message.mentions.members.first();
        if (!target) return message.reply('❌ Tag member yang ingin dibebaskan! Contoh: `!unjail @user`');

        const jailRole = message.guild.roles.cache.find(r => r.name === JAIL_ROLE_NAME);
        if (!jailRole || !target.roles.cache.has(jailRole.id)) {
            return message.reply('⚠️ Member tersebut tidak sedang dipenjara.');
        }

        try {
            // Kembalikan role lama jika tersimpan
            const previousRoles = savedRoles.get(target.id) || [];
            await target.roles.set(previousRoles);
            savedRoles.delete(target.id);

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setTitle('🔓 BEBAS / UNJAIL')
                .setDescription(`${target} telah dibebaskan dari penjara oleh ${message.author}.`)
                .setTimestamp();

            message.channel.send({ embeds: [embed] });
        } catch (err) {
            console.error(err);
            message.reply('❌ Gagal membebaskan member. Cek hierarki role bot.');
        }
    }
});

client.login(process.env.DISCORD_TOKEN);
