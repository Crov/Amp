require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const auth = require('./middleware/auth');
const library = require('./middleware/library');
const errorMiddleware = require('./middleware/error');
const homeController = require('./controllers/home.controller');

const app = express();
const port = process.env.PORT || 3000;

async function main() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB connected');

        app.listen(port, '0.0.0.0', () => {
            console.log(`Server is running on port ${port}`);
        });
    } catch (err) {
        console.error('MongoDB connection error: ', err);
        process.exit(1);
    }
}

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static('./public'));

app.set('view engine', 'ejs');
app.set('views', './views');

app.locals.formatDuration = (seconds) =>
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

app.use(auth.populateUser);
app.use(library.populateLibrary);

app.get('/', (req, res) => {
    return res.locals.currentUser
        ? res.redirect('/home')
        : res.redirect('/register');
});

app.get('/home', auth.authenticateToken, homeController.getHome);

app.use('/', require('./routes/auth.route'));
app.use('/users', require('./routes/user.route'));
app.use('/artists', require('./routes/artist.route'));
app.use('/songs', require('./routes/song.route'));
app.use('/playlists', require('./routes/playlist.route'));

app.use(errorMiddleware.notFound);
app.use(errorMiddleware.server);

main();